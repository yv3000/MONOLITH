import { useState } from "react";
import { Loader2, AlertTriangle } from "lucide-react";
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
import { useToast } from "@/components/ui/use-toast";
import { deleteFile, purgeDir } from "@/lib/rclone/operations";
import type { RcloneFile } from "@/lib/rclone/types";

interface Payload {
  provider: string;
  path: string;
  file: RcloneFile;
}

export default function DeleteConfirmModal() {
  const activeModal = useUIStore((s) => s.activeModal);
  const payload = useUIStore((s) => s.modalPayload as Payload | undefined);
  const closeModal = useUIStore((s) => s.closeModal);
  const refresh = useFileStore((s) => s.refresh);
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);

  const open = activeModal === "deleteConfirm" && !!payload;
  if (!open || !payload) {
    return (
      <Dialog open={false} onOpenChange={() => {}}>
        <DialogContent />
      </Dialog>
    );
  }

  const submit = async () => {
    setBusy(true);
    try {
      if (payload.file.IsDir) {
        await purgeDir(payload.provider, payload.path);
      } else {
        await deleteFile(payload.provider, payload.path);
      }
      toast({ title: "Deleted" });
      await refresh();
      closeModal();
    } catch (e) {
      toast({
        variant: "destructive",
        title: "Delete failed",
        description: String(e),
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && closeModal()}>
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
