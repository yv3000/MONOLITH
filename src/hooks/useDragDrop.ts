import { useCallback, useState } from "react";
import { copyFile, moveFile } from "@/lib/rclone/operations";
import { useJobStore } from "@/stores/jobStore";
import { joinPath } from "@/lib/utils/path";

export interface DragPayload {
  /** rclone remote name */
  provider: string;
  /** Full path inside provider (file or dir) */
  path: string;
  isDir: boolean;
}

/**
 * Cross-cloud drag/drop coordination. The dragged item carries provider+path,
 * drop target invokes copy/move via RC API and registers the resulting jobid.
 */
export function useDragDrop() {
  const [dragging, setDragging] = useState<DragPayload | null>(null);
  const addJob = useJobStore((s) => s.addJob);

  const onDragStart = useCallback(
    (payload: DragPayload, e: React.DragEvent) => {
      setDragging(payload);
      e.dataTransfer.effectAllowed = "copyMove";
      e.dataTransfer.setData(
        "application/x-nimbusher",
        JSON.stringify(payload),
      );
    },
    [],
  );

  const onDragEnd = useCallback(() => setDragging(null), []);

  const onDrop = useCallback(
    async (
      target: { provider: string; path: string },
      e: React.DragEvent,
    ): Promise<number | null> => {
      e.preventDefault();
      let payload: DragPayload | null = dragging;
      if (!payload) {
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
      if (samePath) return null;

      const isMove = e.altKey === false && sameProvider;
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
        setDragging(null);
      }
    },
    [dragging, addJob],
  );

  return { dragging, onDragStart, onDragEnd, onDrop };
}
