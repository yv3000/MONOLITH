import { type DragEvent, type MouseEvent } from "react";
import { useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { formatBytes } from "@/lib/utils/filesize";
import { useFileStore } from "@/stores/fileStore";
import { useUIStore } from "@/stores/uiStore";
import { useDragDrop } from "@/hooks/useDragDrop";
import { useDragStore, resolveIsMove } from "@/stores/dragStore";
import { joinPath } from "@/lib/utils/path";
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
  const selectedFiles = useFileStore((s) => s.selectedFiles);
  const selectFile = useFileStore((s) => s.selectFile);
  const openModal = useUIStore((s) => s.openModal);
  const { onDragStart, onDragEnd, onDrop } = useDragDrop();
  const hover = useDragStore((s) => s.hover);

  const fullPath = joinPath(currentPath, file.Name);
  const selected = selectedFiles.has(fullPath);

  const handleClick = (e: MouseEvent) => {
    selectFile(fullPath, e.ctrlKey || e.metaKey);
  };

  const handleDoubleClick = () => {
    if (file.IsDir) {
      navigate(`/files/${provider}/${fullPath}`);
    } else {
      openModal("preview", { provider, path: fullPath, file });
    }
  };

  const handleDragOver = (e: DragEvent) => {
    if (!file.IsDir) return;
    e.preventDefault();
    const src = useDragStore.getState().drag?.sourceProvider;
    const move = resolveIsMove(src === provider, e.altKey);
    e.dataTransfer.dropEffect = move ? "move" : "copy";
    hover(provider, e.altKey, e.clientX, e.clientY);
  };

  return (
    <FileContextMenu
      file={file}
      provider={provider}
      currentPath={currentPath}
      fullPath={fullPath}
    >
      <div
        draggable
        onDragStart={(e) =>
          onDragStart(
            { provider, path: fullPath, isDir: file.IsDir },
            e,
          )
        }
        onDragEnd={onDragEnd}
        onDragOver={handleDragOver}
        onDrop={(e) =>
          file.IsDir
            ? void onDrop({ provider, path: fullPath }, e)
            : undefined
        }
        onClick={handleClick}
        onDoubleClick={handleDoubleClick}
        className={cn(
          "group flex items-center gap-3 px-3 py-2 rounded-md cursor-pointer transition-colors",
          selected
            ? "bg-accent"
            : "hover:bg-accent/50",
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
