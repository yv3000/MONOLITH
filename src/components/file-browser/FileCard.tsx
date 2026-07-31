import {
  type DragEvent,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import { useNavigate } from "react-router-dom";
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

interface FileCardProps {
  file: RcloneFile;
  provider: string;
  currentPath: string;
}

export default function FileCard({ file, provider, currentPath }: FileCardProps) {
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
    event.dataTransfer.dropEffect = resolveIsMove(
      source === provider,
      event.altKey,
    )
      ? "move"
      : "copy";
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
          "flex flex-col items-center gap-2 p-3 rounded-lg border cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          selected
            ? "border-primary bg-accent"
            : "border-transparent hover:border-border hover:bg-accent/40",
        )}
      >
        <div className="h-16 w-16 rounded-md bg-muted flex items-center justify-center">
          <FileIcon filename={file.Name} isDir={file.IsDir} size={32} />
        </div>
        <p className="text-xs text-center truncate max-w-full font-medium">
          {file.Name}
        </p>
        <p className="text-[10px] text-muted-foreground">
          {file.IsDir ? "Folder" : formatBytes(file.Size)}
        </p>
      </div>
    </FileContextMenu>
  );
}
