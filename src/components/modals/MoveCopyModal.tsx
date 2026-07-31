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
import { useJobStore } from "@/stores/jobStore";
import { useToast } from "@/components/ui/use-toast";
import { copyEntry, moveEntry } from "@/lib/rclone/operations";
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
  const activeModal = useUIStore((state) => state.activeModal);
  const payload = useUIStore((state) => state.modalPayload as Payload | undefined);
  const closeModal = useUIStore((state) => state.closeModal);
  const providers = useProviderStore((state) => state.providers);
  const addJob = useJobStore((state) => state.addJob);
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
      <Dialog open={false} onOpenChange={() => undefined}>
        <DialogContent />
      </Dialog>
    );
  }

  const submit = async () => {
    if (!target) return;
    setBusy(true);
    try {
      const destination = joinPath(destPath.trim(), payload.file.Name);
      const jobid = await (mode === "move" ? moveEntry : copyEntry)(
        payload.provider,
        payload.path,
        target,
        destination,
        payload.file.IsDir,
      );
      addJob({
        id: jobid,
        type: mode,
        srcPath: payload.path,
        srcProvider: payload.provider,
        dstPath: destination,
        dstProvider: target,
        status: "running",
        progress: 0,
      });
      toast({ title: `${mode === "move" ? "Moving" : "Copying"}…` });
      closeModal();
    } catch (error) {
      toast({
        variant: "destructive",
        title: `${mode === "move" ? "Move" : "Copy"} failed`,
        description: String(error),
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => !nextOpen && closeModal()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{mode === "move" ? "Move" : "Copy"} to…</DialogTitle>
          <DialogDescription>
            <span className="font-mono">{payload.file.Name}</span>
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <fieldset className="space-y-1">
            <legend className="text-sm font-medium">Destination cloud</legend>
            <div className="grid grid-cols-2 gap-2 max-h-60 overflow-y-auto">
              {providers.map((provider) => (
                <button
                  type="button"
                  key={provider.id}
                  aria-pressed={target === provider.id}
                  onClick={() => setTarget(provider.id)}
                  className={cn(
                    "flex items-center gap-2 p-2 rounded-md border transition-colors text-left",
                    target === provider.id
                      ? "border-primary bg-accent"
                      : "border-border hover:bg-accent/50",
                  )}
                >
                  <ProviderIcon
                    icon={provider.icon}
                    color={provider.color}
                    size={24}
                  />
                  <span className="text-sm font-medium truncate">
                    {provider.displayName}
                  </span>
                </button>
              ))}
            </div>
          </fieldset>

          <div className="space-y-1">
            <label htmlFor="move-copy-destination" className="text-sm font-medium">
              Destination path
            </label>
            <Input
              id="move-copy-destination"
              value={destPath}
              onChange={(event) => setDestPath(event.target.value)}
              placeholder="/ (root)"
            />
            <p className="text-xs text-muted-foreground">
              Entry will be saved as{" "}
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
