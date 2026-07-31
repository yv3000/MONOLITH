import {
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Upload } from "lucide-react";
import { useDragDrop } from "@/hooks/useDragDrop";
import { useDragStore } from "@/stores/dragStore";
import { useJobStore } from "@/stores/jobStore";
import { uploadFile } from "@/lib/tauri/daemon";
import { useToast } from "@/components/ui/use-toast";
import { cn } from "@/lib/utils";

interface DropZoneProps {
  provider: string;
  path: string;
  children: ReactNode;
}

export default function DropZone({ provider, path, children }: DropZoneProps) {
  const zone = useRef<HTMLDivElement>(null);
  const [over, setOver] = useState(false);
  const [osOver, setOsOver] = useState(false);
  const { onDrop } = useDragDrop();
  const hover = useDragStore((state) => state.hover);
  const addJob = useJobStore((state) => state.addJob);
  const { toast } = useToast();

  useEffect(() => {
    const currentWindow = getCurrentWindow();
    let scaleFactor = window.devicePixelRatio || 1;
    void currentWindow.scaleFactor().then((value) => {
      scaleFactor = value;
    });

    const inside = (position: { x: number; y: number }) => {
      const bounds = zone.current?.getBoundingClientRect();
      if (!bounds) return false;
      const x = position.x / scaleFactor;
      const y = position.y / scaleFactor;
      return x >= bounds.left && x <= bounds.right && y >= bounds.top && y <= bounds.bottom;
    };

    const unlisten = currentWindow.onDragDropEvent(async (event) => {
      const payload = event.payload;
      if (payload.type === "leave") {
        setOsOver(false);
        return;
      }
      const isInside = inside(payload.position);
      if (payload.type === "enter" || payload.type === "over") {
        setOsOver(isInside);
        return;
      }
      setOsOver(false);
      if (!isInside || payload.paths.length === 0) return;

      let started = 0;
      for (const localPath of payload.paths) {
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
        } catch (error) {
          toast({
            variant: "destructive",
            title: "Upload failed",
            description: String(error),
          });
        }
      }
      if (started > 0) {
        toast({
          title: `Uploading ${started} file${started === 1 ? "" : "s"} to ${provider}`,
        });
      }
    });
    return () => void unlisten.then((dispose) => dispose());
  }, [addJob, path, provider, toast]);

  const handleDragOver = useCallback(
    (event: React.DragEvent) => {
      if (!event.dataTransfer.types.includes("application/x-monolith")) return;
      event.preventDefault();
      setOver(true);
      hover(provider, event.altKey, event.clientX, event.clientY);
    },
    [hover, provider],
  );

  const handleDrop = useCallback(
    async (event: React.DragEvent) => {
      if (!event.dataTransfer.types.includes("application/x-monolith")) return;
      event.preventDefault();
      setOver(false);
      await onDrop({ provider, path }, event);
    },
    [onDrop, path, provider],
  );

  return (
    <div
      ref={zone}
      onDragOver={handleDragOver}
      onDragLeave={() => setOver(false)}
      onDrop={handleDrop}
      className="relative flex-1 flex flex-col"
    >
      {children}
      {(over || osOver) && (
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
