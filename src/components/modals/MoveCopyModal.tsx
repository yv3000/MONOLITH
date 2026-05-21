import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useUIStore } from "@/stores/uiStore";
import { useProviderStore } from "@/stores/providerStore";
import { useFileStore } from "@/stores/fileStore";
import { useJobStore } from "@/stores/jobStore";
import { useToast } from "@/components/ui/use-toast";
import { copyFile, moveFile } from "@/lib/rclone/operations";
import { joinPath } from "@/lib/utils/path";
import ProviderIcon from "@/components/providers/ProviderIcon";
import { cn } from "@/lib/utils";
import type { RcloneFile } from "@/lib/rclone/types";

interface Payload {
  provider: string;
  path: string;
  file: RcloneFile;
}

interface MoveCopyModalProps {
  mode: "move" | "copy";
}

export default function MoveCopyModal({ mode }: MoveCopyModalProps) {
  const activeModal = useUIStore((s) => s.activeModal);
  const payload = useUIStore((s) => s.modalPayload as Payload | undefined);
  const closeModal = useUIStore((s) => s.closeModal);
  const providers = useProviderStore((s) => s.providers);
  const refresh = useFileStore((s) => s.refresh);
  const addJob = useJobStore((s) => s.addJob);
  const { toast } = useToast();

  const [target, setTarget] = useState<string | null>(null);
  const [destPath, setDestPath] = useState("");
  const [busy, setBusy] = useState(false);

  const open = activeModal === mode && !!payload;

  useEffect(() => {
    if (open && payload) {
      setTarget(payload.provider);
      setDestPath("");
    }
  }, [open, payload]);

  if (!open || !payload) {
    return (
      <Dialog open={false} onOpenChange={() => {}}>
        <DialogContent />
      </Dialog>
    );
  }

  const submit = async () => {
    if (!target) return;
    setBusy(true);
    try {
      const filename = payload.file.Name;
      const dst = joinPath(destPath.trim(), filename);
      const fn = mode === "move" ? moveFile : copyFile;
      const jobid = await fn(payload.provider, payload.path, target, dst);
      addJob({
        id: jobid,
        type: mode,
        srcPath: payload.path,
        srcProvider: payload.provider,
        dstPath: dst,
        dstProvider: target,
        status: "running",
        progress: 0,
      });
      toast({ title: `${mode === "move" ? "Moving" : "Copying"}…` });
      await refresh();
      closeModal();
    } catch (e) {
      toast({
        variant: "destructive",
        title: `${mode === "move" ? "Move" : "Copy"} failed`,
        description: String(e),
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && closeModal()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            {mode === "move" ? "Move" : "Copy"} to…
          </DialogTitle>
          <DialogDescription>
            <span className="font-mono">{payload.file.Name}</span>
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1">
            <label className="text-sm font-medium">Destination cloud</label>
            <div className="grid grid-cols-2 gap-2 max-h-60 overflow-y-auto">
              {providers.map((p) => (
                <button
                  key={p.id}
                  onClick={() => setTarget(p.id)}
                  className={cn(
                    "flex items-center gap-2 p-2 rounded-md border transition-colors text-left",
                    target === p.id
                      ? "border-primary bg-accent"
                      : "border-border hover:bg-accent/50",
                  )}
                >
                  <ProviderIcon icon={p.icon} color={p.color} size={24} />
                  <span className="text-sm font-medium truncate">
                    {p.displayName}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-sm font-medium">Destination path</label>
            <Input
              value={destPath}
              onChange={(e) => setDestPath(e.target.value)}
              placeholder="/ (root)"
            />
            <p className="text-xs text-muted-foreground">
              File will be saved as{" "}
              <span className="font-mono">
                {target}:{joinPath(destPath, payload.file.Name)}
              </span>
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={closeModal} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={busy || !target}>
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : mode === "move" ? (
              "Move"
            ) : (
              "Copy"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
