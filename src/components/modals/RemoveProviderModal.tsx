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

  const submit = async () => {
    setBusy(true);
    try {
      await rmProvider(payload.id);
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
            This removes the connection from NimbusHer. Your files in{" "}
            <strong>{payload.id}</strong> are not deleted.
          </DialogDescription>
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
