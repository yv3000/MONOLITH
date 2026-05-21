import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useUIStore } from "@/stores/uiStore";
import { useFileStore } from "@/stores/fileStore";
import { useJobStore } from "@/stores/jobStore";
import { useToast } from "@/components/ui/use-toast";
import { moveFile } from "@/lib/rclone/operations";
import { dirname, basename, joinPath } from "@/lib/utils/path";
import type { RcloneFile } from "@/lib/rclone/types";

interface Payload {
  provider: string;
  path: string;
  file: RcloneFile;
}

export default function RenameModal() {
  const activeModal = useUIStore((s) => s.activeModal);
  const payload = useUIStore((s) => s.modalPayload as Payload | undefined);
  const closeModal = useUIStore((s) => s.closeModal);
  const refresh = useFileStore((s) => s.refresh);
  const addJob = useJobStore((s) => s.addJob);
  const { toast } = useToast();
  const [newName, setNewName] = useState("");
  const [busy, setBusy] = useState(false);

  const open = activeModal === "rename" && !!payload;

  useEffect(() => {
    if (open && payload) setNewName(payload.file.Name);
  }, [open, payload]);

  const submit = async () => {
    if (!payload || !newName.trim() || newName === payload.file.Name) {
      closeModal();
      return;
    }
    setBusy(true);
    try {
      const parent = dirname(payload.path);
      const dst = joinPath(parent, newName.trim());
      const jobid = await moveFile(
        payload.provider,
        payload.path,
        payload.provider,
        dst,
      );
      addJob({
        id: jobid,
        type: "move",
        srcPath: payload.path,
        dstPath: dst,
        srcProvider: payload.provider,
        dstProvider: payload.provider,
        status: "running",
        progress: 0,
      });
      toast({ title: "Renaming…" });
      await refresh();
      closeModal();
    } catch (e) {
      toast({
        variant: "destructive",
        title: "Rename failed",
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
          <DialogTitle>Rename</DialogTitle>
        </DialogHeader>
        <Input
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          autoFocus
          onKeyDown={(e) => e.key === "Enter" && void submit()}
        />
        <DialogFooter>
          <Button variant="outline" onClick={closeModal} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={busy || !newName.trim()}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Rename"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
