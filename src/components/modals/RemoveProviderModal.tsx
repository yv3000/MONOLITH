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
import { useProviderStore } from "@/stores/providerStore";
import { useToast } from "@/components/ui/use-toast";
import { removeProvider as rmProvider } from "@/lib/tauri/daemon";

interface Payload {
  id: string;
}

export default function RemoveProviderModal() {
  const activeModal = useUIStore((s) => s.activeModal);
  const payload = useUIStore((s) => s.modalPayload as Payload | undefined);
  const closeModal = useUIStore((s) => s.closeModal);
  const fetchProviders = useProviderStore((s) => s.fetchProviders);
  const removeProviderLocal = useProviderStore((s) => s.removeProviderLocal);
  const providers = useProviderStore((s) => s.providers);
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);

  const open = activeModal === "removeProvider" && !!payload;
  if (!open || !payload) {
    return (
      <Dialog open={false} onOpenChange={() => {}}>
        <DialogContent />
      </Dialog>
    );
  }

  const target = providers.find((p) => p.id === payload.id);
  const dependents = providers
    .filter((p) => p.upstreams?.includes(payload.id))
    .map((p) => p.id);

  const submit = async () => {
    setBusy(true);
    try {
      await rmProvider(payload.id);
      // A combined cloud owns a hidden union pool; the upstream accounts stay.
      if (target?.pool) await rmProvider(target.pool);
      removeProviderLocal(payload.id);
      await fetchProviders();
      toast({ title: "Cloud disconnected" });
      closeModal();
    } catch (e) {
      toast({
        variant: "destructive",
        title: "Failed",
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
            Disconnect {payload.id}?
          </DialogTitle>
          <DialogDescription>
            This removes the connection from MONOLITH. Your files in{" "}
            <strong>{payload.id}</strong> are not deleted.
          </DialogDescription>
          {dependents.length > 0 && (
            <p role="alert" className="text-sm text-destructive">
              {dependents.join(", ")} combine this cloud and will stop working
              if you disconnect it.
            </p>
          )}
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={closeModal} disabled={busy}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={submit} disabled={busy}>
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              "Disconnect"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
