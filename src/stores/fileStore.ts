import { create } from "zustand";
import { listFiles } from "@/lib/rclone/operations";
import type { RcloneFile } from "@/lib/rclone/types";
import type { FileLocation, SortField, SortOrder, ViewMode } from "@/types/file";

interface FileState {
  location: FileLocation;
  files: RcloneFile[];
  loading: boolean;
  error: string | null;
  selectedFiles: Set<string>;
  viewMode: ViewMode;
  sortBy: SortField;
  sortOrder: SortOrder;
  searchQuery: string;
  navigate: (provider: string, path: string) => Promise<void>;
  refresh: () => Promise<void>;
  selectFile: (path: string, multi?: boolean) => void;
  selectRange: (paths: string[]) => void;
  clearSelection: () => void;
  setViewMode: (mode: ViewMode) => void;
  setSort: (sortBy: SortField, sortOrder?: SortOrder) => void;
  setSearchQuery: (query: string) => void;
}

let navigationController: AbortController | null = null;

export const useFileStore = create<FileState>((set, get) => ({
  location: { provider: "", path: "" },
  files: [],
  loading: false,
  error: null,
  selectedFiles: new Set(),
  viewMode: "list",
  sortBy: "name",
  sortOrder: "asc",
  searchQuery: "",

  navigate: async (provider, path) => {
    navigationController?.abort();
    const controller = new AbortController();
    navigationController = controller;
    set({
      loading: true,
      error: null,
      selectedFiles: new Set(),
      location: { provider, path },
    });
    try {
      const files = await listFiles(provider, path, controller.signal);
      if (!controller.signal.aborted) set({ files, loading: false });
    } catch (error) {
      if (!controller.signal.aborted) {
        set({ error: String(error), loading: false, files: [] });
      }
    } finally {
      if (navigationController === controller) navigationController = null;
    }
  },

  refresh: async () => {
    const { location, navigate } = get();
    if (location.provider) await navigate(location.provider, location.path);
  },

  selectFile: (path, multi = false) =>
    set((state) => {
      const selected = new Set(state.selectedFiles);
      if (multi) {
        if (selected.has(path)) selected.delete(path);
        else selected.add(path);
      } else {
        selected.clear();
        selected.add(path);
      }
      return { selectedFiles: selected };
    }),

  selectRange: (paths) => set({ selectedFiles: new Set(paths) }),
  clearSelection: () => set({ selectedFiles: new Set() }),
  setViewMode: (viewMode) => set({ viewMode }),
  setSort: (sortBy, sortOrder) =>
    set((state) => ({
      sortBy,
      sortOrder:
        sortOrder ??
        (state.sortBy === sortBy && state.sortOrder === "asc" ? "desc" : "asc"),
    })),
  setSearchQuery: (searchQuery) => set({ searchQuery }),
}));
