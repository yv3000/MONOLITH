import { useState } from "react";
import { Loader2, Upload as UploadIcon, X } from "lucide-react";
import { open as openDialog } from "@tauri-apps/plugin-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useUIStore } from "@/stores/uiStore";
import { useFileStore } from "@/stores/fileStore";
import { useJobStore } from "@/stores/jobStore";
import { useToast } from "@/components/ui/use-toast";
import { uploadFile } from "@/lib/tauri/daemon";
import { basename } from "@/lib/utils/path";

export default function UploadModal() {
  const activeModal = useUIStore((s) => s.activeModal);
  const closeModal = useUIStore((s) => s.closeModal);
  const location = useFileStore((s) => s.location);
  const refresh = useFileStore((s) => s.refresh);
  const addJob = useJobStore((s) => s.addJob);
  const { toast } = useToast();

  const [files, setFiles] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const open = activeModal === "upload";

  const pick = async () => {
    try {
      const selected = await openDialog({
        multiple: true,
        directory: false,
      });
      if (Array.isArray(selected)) setFiles(selected);
      else if (typeof selected === "string") setFiles([selected]);
    } catch (e) {
      toast({
        variant: "destructive",
        title: "Could not open file picker",
        description: String(e),
      });
    }
  };

  const submit = async () => {
    if (!location.provider || files.length === 0) return;
    setBusy(true);
    let success = 0;
    for (const lp of files) {
      try {
        const jobid = await uploadFile(lp, location.provider, location.path);
        addJob({
          id: jobid,
          type: "upload",
          srcPath: lp,
          dstPath: location.path,
          dstProvider: location.provider,
          status: "running",
          progress: 0,
        });
        success++;
      } catch (e) {
        toast({
          variant: "destructive",
          title: `Upload failed: ${basename(lp)}`,
          description: String(e),
        });
      }
    }
    if (success > 0) {
      toast({
        title: `Uploading ${success} file${success !== 1 ? "s" : ""}`,
      });
      await refresh();
    }
    setBusy(false);
    setFiles([]);
    closeModal();
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) {
          setFiles([]);
          closeModal();
        }
      }}
    >
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Upload files</DialogTitle>
          <DialogDescription>
            Files will be uploaded to{" "}
            <span className="font-mono">
              {location.provider}:{location.path || "/"}
            </span>
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <Button onClick={pick} variant="outline" className="w-full">
            <UploadIcon className="h-4 w-4" />
            Select files…
          </Button>

          {files.length > 0 && (
            <div className="space-y-1 max-h-48 overflow-y-auto rounded-md border border-border p-2">
              {files.map((f) => (
                <div
                  key={f}
                  className="flex items-center gap-2 text-sm px-2 py-1"
                >
                  <span className="flex-1 truncate font-mono text-xs">
                    {basename(f)}
                  </span>
                  <button
                    onClick={() => setFiles((fs) => fs.filter((x) => x !== f))}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={closeModal} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={busy || files.length === 0}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Upload"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
