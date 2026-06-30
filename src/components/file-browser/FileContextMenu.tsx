import { type ReactNode } from "react";
import { Copy, Download, Edit3, Eye, FolderInput, Trash2 } from "lucide-react";
import { save } from "@tauri-apps/plugin-dialog";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { useUIStore } from "@/stores/uiStore";
import { useJobStore } from "@/stores/jobStore";
import { useToast } from "@/components/ui/use-toast";
import { downloadFile } from "@/lib/tauri/daemon";
import type { RcloneFile } from "@/lib/rclone/types";

interface FileContextMenuProps {
  file: RcloneFile;
  provider: string;
  currentPath: string;
  fullPath: string;
  children: ReactNode;
}

/** Right-click menu for file/folder rows + cards. */
export default function FileContextMenu({
  file,
  provider,
  fullPath,
  children,
}: FileContextMenuProps) {
  const openModal = useUIStore((s) => s.openModal);
  const addJob = useJobStore((s) => s.addJob);
  const { toast } = useToast();

  // FEATURE 1: download to a user-chosen location via the native save dialog.
  const handleDownload = async () => {
    try {
      const savePath = await save({ defaultPath: file.Name });
      if (!savePath) return; // cancelled
      const slash = Math.max(
        savePath.lastIndexOf("/"),
        savePath.lastIndexOf("\\"),
      );
      const dir = slash >= 0 ? savePath.slice(0, slash) : "";
      const name = slash >= 0 ? savePath.slice(slash + 1) : file.Name;
      const jobid = await downloadFile(provider, fullPath, dir, name);
      addJob({
        id: jobid,
        type: "download",
        srcPath: fullPath,
        srcProvider: provider,
        dstPath: savePath,
        status: "running",
        progress: 0,
      });
      toast({ title: "Downloading…", description: name });
    } catch (e) {
      toast({
        variant: "destructive",
        title: "Download failed",
        description: String(e),
      });
    }
  };

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
      <ContextMenuContent>
        {!file.IsDir && (
          <ContextMenuItem
            onSelect={() =>
              openModal("preview", { provider, path: fullPath, file })
            }
          >
            <Eye className="h-4 w-4" />
            Preview
          </ContextMenuItem>
        )}
        <ContextMenuItem
          onSelect={() => openModal("rename", { provider, path: fullPath, file })}
        >
          <Edit3 className="h-4 w-4" />
          Rename
        </ContextMenuItem>
        <ContextMenuItem
          onSelect={() => openModal("move", { provider, path: fullPath, file })}
        >
          <FolderInput className="h-4 w-4" />
          Move to…
        </ContextMenuItem>
        <ContextMenuItem
          onSelect={() => openModal("copy", { provider, path: fullPath, file })}
        >
          <Copy className="h-4 w-4" />
          Copy to…
        </ContextMenuItem>
        {!file.IsDir && (
          <ContextMenuItem onSelect={() => void handleDownload()}>
            <Download className="h-4 w-4" />
            Download
          </ContextMenuItem>
        )}
        <ContextMenuSeparator />
        <ContextMenuItem
          onSelect={() =>
            openModal("deleteConfirm", { provider, path: fullPath, file })
          }
          className="text-destructive focus:text-destructive"
        >
          <Trash2 className="h-4 w-4" />
          Delete
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}
