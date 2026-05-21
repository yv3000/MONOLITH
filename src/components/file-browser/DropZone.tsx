import { type ReactNode, useCallback, useState } from "react";
import { Upload } from "lucide-react";
import { useDragDrop } from "@/hooks/useDragDrop";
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
 * Wraps children with a drag-over overlay and routes:
 * - Cross-cloud drops (via useDragDrop)
 * - External file drops (via Tauri upload_file invoke)
 */
export default function DropZone({ provider, path, children }: DropZoneProps) {
  const [over, setOver] = useState(false);
  const { onDrop } = useDragDrop();
  const refresh = useFileStore((s) => s.refresh);
  const addJob = useJobStore((s) => s.addJob);
  const { toast } = useToast();

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setOver(true);
  }, []);

  const handleDragLeave = useCallback(() => setOver(false), []);

  const handleDrop = useCallback(
    async (e: React.DragEvent) => {
      e.preventDefault();
      setOver(false);

      // 1) Internal cross-cloud transfer
      if (e.dataTransfer.types.includes("application/x-nimbusher")) {
        await onDrop({ provider, path }, e);
        await refresh();
        return;
      }

      // 2) External file uploads
      const files = Array.from(e.dataTransfer.files);
      if (files.length === 0) return;

      // Tauri exposes file paths through __webkit_dropped_files in dev,
      // but the standard `File` object lacks the local path. We use the
      // experimental `path` field if present (Tauri patches webkit).
      // Fallback: notify user to use the upload button.
      const localPaths: string[] = files
        .map((f) => (f as File & { path?: string }).path)
        .filter((p): p is string => Boolean(p));

      if (localPaths.length === 0) {
        toast({
          variant: "destructive",
          title: "Upload not supported via drop here",
          description: "Use the Upload button instead.",
        });
        return;
      }

      for (const lp of localPaths) {
        try {
          const jobid = await uploadFile(lp, provider, path);
          addJob({
            id: jobid,
            type: "upload",
            srcPath: lp,
            dstPath: path,
            dstProvider: provider,
            status: "running",
            progress: 0,
          });
        } catch (err) {
          toast({
            variant: "destructive",
            title: "Upload failed",
            description: String(err),
          });
        }
      }
    },
    [onDrop, provider, path, refresh, addJob, toast],
  );

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className="relative flex-1 flex flex-col"
    >
      {children}
      {over && (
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
