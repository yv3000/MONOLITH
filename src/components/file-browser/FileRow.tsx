import {
  type DragEvent,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import { useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { formatBytes } from "@/lib/utils/filesize";
import { useFileStore } from "@/stores/fileStore";
import { useUIStore } from "@/stores/uiStore";
import { useDragDrop } from "@/hooks/useDragDrop";
import { useDragStore, resolveIsMove } from "@/stores/dragStore";
import { fileRoute, joinPath } from "@/lib/utils/path";
import type { RcloneFile } from "@/lib/rclone/types";
import { cn } from "@/lib/utils";
import FileIcon from "./FileIcon";
import FileContextMenu from "./FileContextMenu";

interface FileRowProps {
  file: RcloneFile;
  provider: string;
  currentPath: string;
}

export default function FileRow({ file, provider, currentPath }: FileRowProps) {
  const navigate = useNavigate();
  const selectedFiles = useFileStore((state) => state.selectedFiles);
  const selectFile = useFileStore((state) => state.selectFile);
  const openModal = useUIStore((state) => state.openModal);
  const { onDragStart, onDragEnd, onDrop } = useDragDrop();
  const hover = useDragStore((state) => state.hover);
  const fullPath = joinPath(currentPath, file.Name);
  const selected = selectedFiles.has(fullPath);

  const open = () => {
    if (file.IsDir) navigate(fileRoute(provider, fullPath));
    else openModal("preview", { provider, path: fullPath, file });
  };

  const handleClick = (event: MouseEvent) => {
    selectFile(fullPath, event.ctrlKey || event.metaKey);
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Enter") open();
    if (event.key === " ") {
      event.preventDefault();
      selectFile(fullPath, event.ctrlKey || event.metaKey);
    }
  };

  const handleDragOver = (event: DragEvent) => {
    if (!file.IsDir) return;
    event.preventDefault();
    const source = useDragStore.getState().drag?.sourceProvider;
    const move = resolveIsMove(source === provider, event.altKey);
    event.dataTransfer.dropEffect = move ? "move" : "copy";
    hover(provider, event.altKey, event.clientX, event.clientY);
  };

  return (
    <FileContextMenu
      file={file}
      provider={provider}
      currentPath={currentPath}
      fullPath={fullPath}
    >
      <div
        role="button"
        tabIndex={0}
        draggable
        onDragStart={(event) =>
          onDragStart({ provider, path: fullPath, isDir: file.IsDir }, event)
        }
        onDragEnd={onDragEnd}
        onDragOver={handleDragOver}
        onDrop={(event) =>
          file.IsDir ? void onDrop({ provider, path: fullPath }, event) : undefined
        }
        onClick={handleClick}
        onDoubleClick={open}
        onKeyDown={handleKeyDown}
        className={cn(
          "group flex items-center gap-3 px-3 py-2 rounded-md cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          selected ? "bg-accent" : "hover:bg-accent/50",
        )}
      >
        <FileIcon filename={file.Name} isDir={file.IsDir} size={18} />
        <span className="flex-1 text-sm truncate font-medium">{file.Name}</span>
        <span className="text-xs text-muted-foreground w-24 text-right tabular-nums">
          {file.IsDir ? "" : formatBytes(file.Size)}
        </span>
        <span className="text-xs text-muted-foreground w-32 text-right hidden md:inline">
          {file.ModTime ? format(new Date(file.ModTime), "MMM d, yyyy") : ""}
        </span>
      </div>
    </FileContextMenu>
  );
}
