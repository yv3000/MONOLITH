import { type DragEvent, type MouseEvent } from "react";
import { useNavigate } from "react-router-dom";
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

interface FileCardProps {
  file: RcloneFile;
  provider: string;
  currentPath: string;
}

export default function FileCard({ file, provider, currentPath }: FileCardProps) {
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
    if (file.IsDir) navigate(`/files/${provider}/${fullPath}`);
    else openModal("preview", { provider, path: fullPath, file });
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
          onDragStart({ provider, path: fullPath, isDir: file.IsDir }, e)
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
          "flex flex-col items-center gap-2 p-3 rounded-lg border cursor-pointer transition-colors",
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
