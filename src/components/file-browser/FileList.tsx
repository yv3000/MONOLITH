import { useMemo, useRef } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useFileStore } from "@/stores/fileStore";
import type { RcloneFile } from "@/lib/rclone/types";
import { fileCategory } from "@/lib/utils/mime";
import FileRow from "./FileRow";

interface FileListProps {
  files: RcloneFile[];
  provider: string;
  currentPath: string;
}

function compareFiles(
  a: RcloneFile,
  b: RcloneFile,
  field: string,
  asc: boolean,
): number {
  // Folders always first
  if (a.IsDir !== b.IsDir) return a.IsDir ? -1 : 1;
  let cmp = 0;
  switch (field) {
    case "size":
      cmp = a.Size - b.Size;
      break;
    case "modified":
      cmp = new Date(a.ModTime).getTime() - new Date(b.ModTime).getTime();
      break;
    case "type":
      cmp = fileCategory(a.Name, a.IsDir).localeCompare(
        fileCategory(b.Name, b.IsDir),
      );
      break;
    case "name":
    default:
      cmp = a.Name.localeCompare(b.Name);
  }
  return asc ? cmp : -cmp;
}

export default function FileList({
  files,
  provider,
  currentPath,
}: FileListProps) {
  const sortBy = useFileStore((s) => s.sortBy);
  const sortOrder = useFileStore((s) => s.sortOrder);
  const searchQuery = useFileStore((s) => s.searchQuery);

  const filtered = useMemo(() => {
    const sorted = [...files].sort((a, b) =>
      compareFiles(a, b, sortBy, sortOrder === "asc"),
    );
    if (!searchQuery.trim()) return sorted;
    const q = searchQuery.toLowerCase();
    return sorted.filter((f) => f.Name.toLowerCase().includes(q));
  }, [files, sortBy, sortOrder, searchQuery]);

  const parentRef = useRef<HTMLDivElement>(null);
  const virtualizer = useVirtualizer({
    count: filtered.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 40,
    overscan: 8,
  });

  return (
    <div className="flex-1 overflow-hidden flex flex-col">
      <div className="flex items-center gap-3 px-3 py-2 text-xs font-medium text-muted-foreground border-b border-border">
        <span className="w-[18px]" />
        <span className="flex-1">Name</span>
        <span className="w-24 text-right">Size</span>
        <span className="w-32 text-right hidden md:inline">Modified</span>
      </div>
      <div ref={parentRef} className="flex-1 overflow-auto">
        <div
          style={{
            height: `${virtualizer.getTotalSize()}px`,
            position: "relative",
            width: "100%",
          }}
        >
          {virtualizer.getVirtualItems().map((vi) => {
            const file = filtered[vi.index];
            return (
              <div
                key={vi.key}
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  width: "100%",
                  transform: `translateY(${vi.start}px)`,
                }}
              >
                <FileRow
                  file={file}
                  provider={provider}
                  currentPath={currentPath}
                />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
