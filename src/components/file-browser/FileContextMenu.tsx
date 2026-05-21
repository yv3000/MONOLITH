import { type ReactNode } from "react";
import {
  Copy,
  Download,
  Edit3,
  Eye,
  FolderInput,
  Trash2,
} from "lucide-react";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { useUIStore } from "@/stores/uiStore";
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
          onSelect={() =>
            openModal("rename", { provider, path: fullPath, file })
          }
        >
          <Edit3 className="h-4 w-4" />
          Rename
        </ContextMenuItem>
        <ContextMenuItem
          onSelect={() =>
            openModal("move", { provider, path: fullPath, file })
          }
        >
          <FolderInput className="h-4 w-4" />
          Move to…
        </ContextMenuItem>
        <ContextMenuItem
          onSelect={() =>
            openModal("copy", { provider, path: fullPath, file })
          }
        >
          <Copy className="h-4 w-4" />
          Copy to…
        </ContextMenuItem>
        {!file.IsDir && (
          <ContextMenuItem
            onSelect={() =>
              openModal("upload", {
                mode: "download",
                provider,
                path: fullPath,
                file,
              })
            }
          >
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
