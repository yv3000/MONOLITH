import { Cloud, FolderPlus, Upload, ArrowRightLeft } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import AddProviderModal from "@/components/providers/AddProviderModal";
import { useUIStore } from "@/stores/uiStore";

const QUICK_ACTIONS = [
  { id: "upload", icon: Upload, label: "Upload files" },
  { id: "newFolder", icon: FolderPlus, label: "New folder" },
  { id: "transfer", icon: ArrowRightLeft, label: "Move between clouds" },
] as const;

export default function QuickActions() {
  const navigate = useNavigate();
  const openModal = useUIStore((s) => s.openModal);

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
      <AddProviderModal>
        <button className="rounded-lg border border-border bg-card p-4 hover:border-foreground/20 transition-colors text-left">
          <div className="w-10 h-10 rounded-md bg-primary/10 text-primary flex items-center justify-center mb-2">
            <Cloud className="h-5 w-5" />
          </div>
          <p className="font-medium text-sm">Connect cloud</p>
          <p className="text-xs text-muted-foreground">Add new storage</p>
        </button>
      </AddProviderModal>

      <button
        onClick={() => openModal("upload")}
        className="rounded-lg border border-border bg-card p-4 hover:border-foreground/20 transition-colors text-left"
      >
        <div className="w-10 h-10 rounded-md bg-emerald-500/10 text-emerald-500 flex items-center justify-center mb-2">
          <Upload className="h-5 w-5" />
        </div>
        <p className="font-medium text-sm">Upload</p>
        <p className="text-xs text-muted-foreground">From your computer</p>
      </button>

      <button
        onClick={() => openModal("newFolder")}
        className="rounded-lg border border-border bg-card p-4 hover:border-foreground/20 transition-colors text-left"
      >
        <div className="w-10 h-10 rounded-md bg-amber-500/10 text-amber-500 flex items-center justify-center mb-2">
          <FolderPlus className="h-5 w-5" />
        </div>
        <p className="font-medium text-sm">New folder</p>
        <p className="text-xs text-muted-foreground">Organize files</p>
      </button>

      <button
        onClick={() => navigate("/files")}
        className="rounded-lg border border-border bg-card p-4 hover:border-foreground/20 transition-colors text-left"
      >
        <div className="w-10 h-10 rounded-md bg-purple-500/10 text-purple-500 flex items-center justify-center mb-2">
          <ArrowRightLeft className="h-5 w-5" />
        </div>
        <p className="font-medium text-sm">Browse files</p>
        <p className="text-xs text-muted-foreground">Open file manager</p>
      </button>
    </div>
  );
}
