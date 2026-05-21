import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useUIStore } from "@/stores/uiStore";
import FilePreview from "@/components/file-browser/FilePreview";
import type { RcloneFile } from "@/lib/rclone/types";

interface Payload {
  provider: string;
  path: string;
  file: RcloneFile;
}

export default function PreviewModal() {
  const activeModal = useUIStore((s) => s.activeModal);
  const payload = useUIStore((s) => s.modalPayload as Payload | undefined);
  const closeModal = useUIStore((s) => s.closeModal);
  const open = activeModal === "preview" && !!payload;

  if (!payload) {
    return (
      <Dialog open={false} onOpenChange={() => {}}>
        <DialogContent />
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && closeModal()}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle className="text-base">Preview</DialogTitle>
        </DialogHeader>
        <FilePreview
          file={payload.file}
          provider={payload.provider}
          fullPath={payload.path}
        />
      </DialogContent>
    </Dialog>
  );
}
