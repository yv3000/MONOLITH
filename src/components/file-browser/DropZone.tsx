import { type ReactNode, useCallback, useEffect, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Upload } from "lucide-react";
import { useDragDrop } from "@/hooks/useDragDrop";
import { useDragStore } from "@/stores/dragStore";
import { useFileStore } from "@/stores/fileStore";
import { useJobStore } from "@/stores/jobStore";
import { uploadFile } from "@/lib/tauri/daemon";
import { useToast } from "@/components/ui/use-toast";
import { cn } from "@/lib/utils";

interface DropZoneProps {
  provider: string;
  path: string;
  children: ReactNode;
}

/**
 * Wraps the file area and handles two kinds of drops:
 *  1. Internal cross-cloud transfers (HTML5 drag carrying `application/x-nimbusher`).
 *  2. OS file uploads — Tauri v2's webview doesn't expose local paths on the
 *     standard `File` object, so we use `onDragDropEvent`, which carries real
 *     filesystem paths, and pipe them through the `upload_file` command.
 */
export default function DropZone({ provider, path, children }: DropZoneProps) {
  const [over, setOver] = useState(false);
  const [osOver, setOsOver] = useState(false);
  const { onDrop } = useDragDrop();
  const hover = useDragStore((s) => s.hover);
  const refresh = useFileStore((s) => s.refresh);
  const addJob = useJobStore((s) => s.addJob);
  const { toast } = useToast();

  useEffect(() => {
    const win = getCurrentWindow();
    const unlistenPromise = win.onDragDropEvent(async (event) => {
      const p = event.payload;
      if (p.type === "enter" || p.type === "over") {
        setOsOver(true);
      } else if (p.type === "leave") {
        setOsOver(false);
      } else if (p.type === "drop") {
        setOsOver(false);
        const paths = p.paths ?? [];
        if (paths.length === 0) return;
        let started = 0;
        for (const localPath of paths) {
          try {
            const jobid = await uploadFile(localPath, provider, path);
            addJob({
              id: jobid,
              type: "upload",
              srcPath: localPath,
              dstPath: path,
              dstProvider: provider,
              status: "running",
              progress: 0,
            });
            started += 1;
          } catch (err) {
            toast({
              variant: "destructive",
              title: "Upload failed",
              description: String(err),
            });
          }
        }
        if (started > 0) {
          toast({
            title: `Uploading ${started} file${started !== 1 ? "s" : ""} to ${provider}`,
          });
          await refresh();
        }
      }
    });
    return () => {
      void unlistenPromise.then((fn) => fn());
    };
  }, [provider, path, addJob, refresh, toast]);

  // Internal cross-cloud drag (carries our custom MIME type). OS file drags do
  // not, and are handled by onDragDropEvent above.
  const handleDragOver = useCallback(
    (e: React.DragEvent) => {
      if (!e.dataTransfer.types.includes("application/x-nimbusher")) return;
      e.preventDefault();
      setOver(true);
      hover(provider, e.altKey, e.clientX, e.clientY);
    },
    [provider, hover],
  );

  const handleDragLeave = useCallback(() => setOver(false), []);

  const handleDrop = useCallback(
    async (e: React.DragEvent) => {
      if (!e.dataTransfer.types.includes("application/x-nimbusher")) return;
      e.preventDefault();
      setOver(false);
      await onDrop({ provider, path }, e);
      await refresh();
    },
    [onDrop, provider, path, refresh],
  );

  const showOverlay = over || osOver;

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className="relative flex-1 flex flex-col"
    >
      {children}
      {showOverlay && (
        <div
          className={cn(
            "absolute inset-0 z-30 flex items-center justify-center pointer-events-none",
            "bg-primary/10 border-2 border-dashed border-primary rounded-lg",
          )}
        >
          <div className="bg-background rounded-lg p-4 shadow-lg flex items-center gap-2">
            <Upload className="h-5 w-5 text-primary" />
            <span className="text-sm font-medium">
              Drop to upload to {provider}:/{path}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
