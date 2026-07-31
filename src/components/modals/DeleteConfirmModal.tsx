import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, Loader2 } from "lucide-react";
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
import { useSettingsStore } from "@/stores/settingsStore";
import { useToast } from "@/components/ui/use-toast";
import { deleteFile, purgeDir } from "@/lib/rclone/operations";
import type { RcloneFile } from "@/lib/rclone/types";

interface Payload {
  provider: string;
  path: string;
  file: RcloneFile;
}

export default function DeleteConfirmModal() {
  const activeModal = useUIStore((state) => state.activeModal);
  const payload = useUIStore((state) => state.modalPayload as Payload | undefined);
  const closeModal = useUIStore((state) => state.closeModal);
  const refresh = useFileStore((state) => state.refresh);
  const addJob = useJobStore((state) => state.addJob);
  const confirmDelete = useSettingsStore((state) => state.confirmDelete);
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const autoStarted = useRef(false);
  const open = activeModal === "deleteConfirm" && !!payload;

  const submit = useCallback(async () => {
    if (!payload) return;
    setBusy(true);
    try {
      if (payload.file.IsDir) {
        const jobid = await purgeDir(payload.provider, payload.path);
        addJob({
          id: jobid,
          type: "delete",
          srcPath: payload.path,
          srcProvider: payload.provider,
          status: "running",
          progress: 0,
        });
        toast({ title: "Deleting folder…" });
      } else {
        await deleteFile(payload.provider, payload.path);
        toast({ title: "Deleted" });
        await refresh();
      }
      closeModal();
    } catch (error) {
      closeModal();
      toast({
        variant: "destructive",
        title: "Delete failed",
        description: String(error),
      });
    } finally {
      setBusy(false);
    }
  }, [addJob, closeModal, payload, refresh, toast]);

  useEffect(() => {
    if (!open) {
      autoStarted.current = false;
    } else if (!confirmDelete && !autoStarted.current) {
      autoStarted.current = true;
      void submit();
    }
  }, [confirmDelete, open, submit]);

  if (!open || !payload || !confirmDelete) {
    return (
      <Dialog open={false} onOpenChange={() => undefined}>
        <DialogContent />
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => !nextOpen && closeModal()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-destructive" />
            Delete {payload.file.IsDir ? "folder" : "file"}?
          </DialogTitle>
          <DialogDescription>
            <span className="font-mono">{payload.file.Name}</span> will be
            permanently deleted from <strong>{payload.provider}</strong>.
            {payload.file.IsDir && " All contents will be removed."}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={closeModal} disabled={busy}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={submit} disabled={busy}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Delete"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
