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
import { useJobStore } from "@/stores/jobStore";
import { useToast } from "@/components/ui/use-toast";
import { moveEntry } from "@/lib/rclone/operations";
import { dirname, joinPath } from "@/lib/utils/path";
import type { RcloneFile } from "@/lib/rclone/types";

interface Payload {
  provider: string;
  path: string;
  file: RcloneFile;
}

export default function RenameModal() {
  const activeModal = useUIStore((state) => state.activeModal);
  const payload = useUIStore((state) => state.modalPayload as Payload | undefined);
  const closeModal = useUIStore((state) => state.closeModal);
  const addJob = useJobStore((state) => state.addJob);
  const { toast } = useToast();
  const [newName, setNewName] = useState("");
  const [busy, setBusy] = useState(false);
  const open = activeModal === "rename" && !!payload;

  useEffect(() => {
    if (open && payload) setNewName(payload.file.Name);
  }, [open, payload]);

  const submit = async () => {
    if (!payload || !newName.trim() || newName.trim() === payload.file.Name) {
      closeModal();
      return;
    }
    setBusy(true);
    try {
      const destination = joinPath(dirname(payload.path), newName.trim());
      const jobid = await moveEntry(
        payload.provider,
        payload.path,
        payload.provider,
        destination,
        payload.file.IsDir,
      );
      addJob({
        id: jobid,
        type: "move",
        srcPath: payload.path,
        dstPath: destination,
        srcProvider: payload.provider,
        dstProvider: payload.provider,
        status: "running",
        progress: 0,
      });
      toast({ title: "Renaming…" });
      closeModal();
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Rename failed",
        description: String(error),
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => !nextOpen && closeModal()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Rename</DialogTitle>
        </DialogHeader>
        <Input
          value={newName}
          onChange={(event) => setNewName(event.target.value)}
          autoFocus
          onKeyDown={(event) => event.key === "Enter" && void submit()}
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
