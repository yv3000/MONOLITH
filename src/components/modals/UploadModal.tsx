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
  const activeModal = useUIStore((state) => state.activeModal);
  const closeModal = useUIStore((state) => state.closeModal);
  const location = useFileStore((state) => state.location);
  const addJob = useJobStore((state) => state.addJob);
  const { toast } = useToast();
  const [files, setFiles] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const open = activeModal === "upload";

  const closeAndReset = () => {
    setFiles([]);
    setBusy(false);
    closeModal();
  };

  const pick = async () => {
    try {
      const selected = await openDialog({ multiple: true, directory: false });
      if (Array.isArray(selected)) setFiles(selected);
      else if (typeof selected === "string") setFiles([selected]);
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Could not open file picker",
        description: String(error),
      });
    }
  };

  const submit = async () => {
    if (!location.provider) {
      toast({
        variant: "destructive",
        title: "Choose a destination",
        description: "Open a connected cloud folder before uploading.",
      });
      return;
    }
    if (files.length === 0) return;
    setBusy(true);
    let started = 0;
    for (const localPath of files) {
      try {
        const jobid = await uploadFile(
          localPath,
          location.provider,
          location.path,
        );
        addJob({
          id: jobid,
          type: "upload",
          srcPath: localPath,
          dstPath: location.path,
          dstProvider: location.provider,
          status: "running",
          progress: 0,
        });
        started += 1;
      } catch (error) {
        toast({
          variant: "destructive",
          title: `Upload failed: ${basename(localPath)}`,
          description: String(error),
        });
      }
    }
    if (started > 0) {
      toast({ title: `Uploading ${started} file${started === 1 ? "" : "s"}` });
    }
    closeAndReset();
  };

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => !nextOpen && closeAndReset()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Upload files</DialogTitle>
          <DialogDescription>
            {location.provider ? (
              <>
                Files will be uploaded to{" "}
                <span className="font-mono">
                  {location.provider}:{location.path || "/"}
                </span>
              </>
            ) : (
              "Open a connected cloud folder to choose an upload destination."
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <Button
            onClick={pick}
            variant="outline"
            className="w-full"
            disabled={!location.provider}
          >
            <UploadIcon className="h-4 w-4" />
            Select files…
          </Button>

          {files.length > 0 && (
            <div className="space-y-1 max-h-48 overflow-y-auto rounded-md border border-border p-2">
              {files.map((file) => (
                <div key={file} className="flex items-center gap-2 text-sm px-2 py-1">
                  <span className="flex-1 truncate font-mono text-xs">
                    {basename(file)}
                  </span>
                  <button
                    onClick={() =>
                      setFiles((current) => current.filter((item) => item !== file))
                    }
                    className="text-muted-foreground hover:text-foreground"
                    aria-label={`Remove ${basename(file)}`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={closeAndReset} disabled={busy}>
            Cancel
          </Button>
          <Button
            onClick={submit}
            disabled={busy || files.length === 0 || !location.provider}
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Upload"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
