import {
  ArrowDownAZ,
  ArrowUpAZ,
  FolderPlus,
  Grid2x2,
  List,
  RotateCw,
  Search,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useFileStore } from "@/stores/fileStore";
import { useUIStore } from "@/stores/uiStore";
import type { SortField } from "@/types/file";

const SORT_OPTIONS: Array<{ id: SortField; label: string }> = [
  { id: "name", label: "Name" },
  { id: "size", label: "Size" },
  { id: "modified", label: "Modified" },
  { id: "type", label: "Type" },
];

export default function FileToolbar() {
  const viewMode = useFileStore((s) => s.viewMode);
  const setViewMode = useFileStore((s) => s.setViewMode);
  const sortBy = useFileStore((s) => s.sortBy);
  const sortOrder = useFileStore((s) => s.sortOrder);
  const setSort = useFileStore((s) => s.setSort);
  const refresh = useFileStore((s) => s.refresh);
  const searchQuery = useFileStore((s) => s.searchQuery);
  const setSearchQuery = useFileStore((s) => s.setSearchQuery);
  const openModal = useUIStore((s) => s.openModal);
  const setCommandOpen = useUIStore((s) => s.setCommandOpen);

  return (
    <div className="flex items-center gap-2">
      <Button variant="outline" size="sm" onClick={() => openModal("upload")}>
        <Upload className="h-4 w-4" />
        Upload
      </Button>
      <Button variant="outline" size="sm" onClick={() => openModal("newFolder")}>
        <FolderPlus className="h-4 w-4" />
        New Folder
      </Button>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setCommandOpen(true)}
        title="Search across all clouds (Ctrl/Cmd+K)"
      >
        <Search className="h-4 w-4" />
        Search clouds
      </Button>

      <div className="ml-auto flex items-center gap-2">
        <div className="relative">
          <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            placeholder="Filter this folder…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-8 w-48 pl-7 text-xs"
          />
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-8 w-8">
              {sortOrder === "asc" ? (
                <ArrowDownAZ className="h-4 w-4" />
              ) : (
                <ArrowUpAZ className="h-4 w-4" />
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel>Sort by</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {SORT_OPTIONS.map(({ id, label }) => (
              <DropdownMenuItem key={id} onClick={() => setSort(id)}>
                {label}
                {sortBy === id && (
                  <span className="ml-auto text-xs">
                    {sortOrder === "asc" ? "↑" : "↓"}
                  </span>
                )}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        <Button
          variant={viewMode === "list" ? "secondary" : "ghost"}
          size="icon"
          className="h-8 w-8"
          onClick={() => setViewMode("list")}
          title="List view"
        >
          <List className="h-4 w-4" />
        </Button>
        <Button
          variant={viewMode === "grid" ? "secondary" : "ghost"}
          size="icon"
          className="h-8 w-8"
          onClick={() => setViewMode("grid")}
          title="Grid view"
        >
          <Grid2x2 className="h-4 w-4" />
        </Button>

        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          onClick={() => void refresh()}
          title="Refresh"
        >
          <RotateCw className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
