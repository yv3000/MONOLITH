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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <div
          onContextMenu={(e) => {
            e.preventDefault();
            // Radix doesn't expose programmatic open well — rely on its asChild + native rclick alternative below
          }}
        >
          {children}
        </div>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        {!file.IsDir && (
          <DropdownMenuItem
            onClick={() => openModal("preview", { provider, path: fullPath, file })}
          >
            <Eye className="h-4 w-4" />
            Preview
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          onClick={() => openModal("rename", { provider, path: fullPath, file })}
        >
          <Edit3 className="h-4 w-4" />
          Rename
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => openModal("move", { provider, path: fullPath, file })}
        >
          <FolderInput className="h-4 w-4" />
          Move to…
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => openModal("copy", { provider, path: fullPath, file })}
        >
          <Copy className="h-4 w-4" />
          Copy to…
        </DropdownMenuItem>
        {!file.IsDir && (
          <DropdownMenuItem
            onClick={() =>
              openModal("upload", { mode: "download", provider, path: fullPath, file })
            }
          >
            <Download className="h-4 w-4" />
            Download
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={() => openModal("deleteConfirm", { provider, path: fullPath, file })}
          className="text-destructive focus:text-destructive"
        >
          <Trash2 className="h-4 w-4" />
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
