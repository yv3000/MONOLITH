import { useMemo } from "react";
import { useFileStore } from "@/stores/fileStore";
import type { RcloneFile } from "@/lib/rclone/types";
import { fileCategory } from "@/lib/utils/mime";
import FileCard from "./FileCard";

interface FileGridProps {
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

export default function FileGrid({ files, provider, currentPath }: FileGridProps) {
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

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-2 overflow-auto">
      {filtered.map((f) => (
        <FileCard
          key={`${f.Path}-${f.Name}`}
          file={f}
          provider={provider}
          currentPath={currentPath}
        />
      ))}
    </div>
  );
}
