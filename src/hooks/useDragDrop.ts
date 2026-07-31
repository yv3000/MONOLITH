import { useCallback } from "react";
import { copyEntry, moveEntry } from "@/lib/rclone/operations";
import { useJobStore } from "@/stores/jobStore";
import { useDragStore, resolveIsMove } from "@/stores/dragStore";
import { joinPath } from "@/lib/utils/path";
import { useToast } from "@/components/ui/use-toast";

export interface DragPayload {
  provider: string;
  path: string;
  isDir: boolean;
}

export function useDragDrop() {
  const addJob = useJobStore((state) => state.addJob);
  const begin = useDragStore((state) => state.begin);
  const end = useDragStore((state) => state.end);
  const { toast } = useToast();

  const onDragStart = useCallback(
    (payload: DragPayload, event: React.DragEvent) => {
      begin({
        sourceProvider: payload.provider,
        path: payload.path,
        isDir: payload.isDir,
      });
      event.dataTransfer.effectAllowed = "copyMove";
      event.dataTransfer.setData(
        "application/x-monolith",
        JSON.stringify(payload),
      );
    },
    [begin],
  );

  const onDragEnd = useCallback(() => end(), [end]);

  const onDrop = useCallback(
    async (
      target: { provider: string; path: string },
      event: React.DragEvent,
    ): Promise<number | null> => {
      event.preventDefault();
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
          const parsed = JSON.parse(
            event.dataTransfer.getData("application/x-monolith"),
          ) as Partial<DragPayload>;
          if (
            typeof parsed.provider !== "string" ||
            typeof parsed.path !== "string" ||
            typeof parsed.isDir !== "boolean"
          ) {
            return null;
          }
          payload = parsed as DragPayload;
        } catch {
          return null;
        }
      }

      const filename = payload.path.split("/").pop() ?? payload.path;
      const destination = joinPath(target.path, filename);
      const sameProvider = payload.provider === target.provider;
      if (sameProvider && destination === payload.path) {
        end();
        return null;
      }

      const isMove = resolveIsMove(sameProvider, event.altKey);
      try {
        const jobid = await (isMove ? moveEntry : copyEntry)(
          payload.provider,
          payload.path,
          target.provider,
          destination,
          payload.isDir,
        );
        addJob({
          id: jobid,
          type: isMove ? "move" : "copy",
          srcPath: payload.path,
          dstPath: destination,
          srcProvider: payload.provider,
          dstProvider: target.provider,
          status: "running",
          progress: 0,
        });
        return jobid;
      } catch (error) {
        toast({
          variant: "destructive",
          title: "Transfer failed",
          description: String(error),
        });
        return null;
      } finally {
        end();
      }
    },
    [addJob, end, toast],
  );

  return { onDragStart, onDragEnd, onDrop };
}
