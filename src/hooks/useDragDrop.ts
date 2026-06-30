import { useCallback } from "react";
import { copyFile, moveFile } from "@/lib/rclone/operations";
import { useJobStore } from "@/stores/jobStore";
import { useDragStore, resolveIsMove } from "@/stores/dragStore";
import { joinPath } from "@/lib/utils/path";

export interface DragPayload {
  /** rclone remote name */
  provider: string;
  /** Full path inside provider (file or dir) */
  path: string;
  isDir: boolean;
}

/**
 * Cross-cloud drag/drop coordination. The dragged item carries provider+path
 * (both in a shared store and the dataTransfer), and the drop target invokes
 * copy/move via the RC API, registering the resulting jobid.
 *
 * Move vs copy is resolved by {@link resolveIsMove}: same-provider defaults to
 * MOVE (Alt = copy); cross-provider defaults to COPY (Alt = move).
 */
export function useDragDrop() {
  const addJob = useJobStore((s) => s.addJob);
  const begin = useDragStore((s) => s.begin);
  const end = useDragStore((s) => s.end);

  const onDragStart = useCallback(
    (payload: DragPayload, e: React.DragEvent) => {
      begin({
        sourceProvider: payload.provider,
        path: payload.path,
        isDir: payload.isDir,
      });
      e.dataTransfer.effectAllowed = "copyMove";
      e.dataTransfer.setData(
        "application/x-nimbusher",
        JSON.stringify(payload),
      );
    },
    [begin],
  );

  const onDragEnd = useCallback(() => end(), [end]);

  const onDrop = useCallback(
    async (
      target: { provider: string; path: string },
      e: React.DragEvent,
    ): Promise<number | null> => {
      e.preventDefault();

      // Prefer the shared store; fall back to the dataTransfer payload.
      let payload: DragPayload | null = null;
      const stored = useDragStore.getState().drag;
      if (stored) {
        payload = {
          provider: stored.sourceProvider,
          path: stored.path,
          isDir: stored.isDir,
        };
      } else {
        try {
          payload = JSON.parse(
            e.dataTransfer.getData("application/x-nimbusher"),
          ) as DragPayload;
        } catch {
          return null;
        }
      }
      if (!payload) return null;

      const filename = payload.path.split("/").pop() ?? payload.path;
      const dstRemote = joinPath(target.path, filename);
      const sameProvider = payload.provider === target.provider;
      const samePath = sameProvider && dstRemote === payload.path;
      if (samePath) {
        end();
        return null;
      }

      const isMove = resolveIsMove(sameProvider, e.altKey);
      const fn = isMove ? moveFile : copyFile;

      try {
        const jobid = await fn(
          payload.provider,
          payload.path,
          target.provider,
          dstRemote,
        );
        addJob({
          id: jobid,
          type: isMove ? "move" : "copy",
          srcPath: payload.path,
          dstPath: dstRemote,
          srcProvider: payload.provider,
          dstProvider: target.provider,
          status: "running",
          progress: 0,
        });
        return jobid;
      } catch (err) {
        console.error("drop transfer failed:", err);
        return null;
      } finally {
        end();
      }
    },
    [addJob, end],
  );

  return { onDragStart, onDragEnd, onDrop };
}
