export interface FileLocation {
  /** rclone remote name (without trailing colon) */
  provider: string;
  /** Current directory inside the provider */
  path: string;
}

export type ViewMode = "list" | "grid";
export type SortField = "name" | "size" | "modified" | "type";
export type SortOrder = "asc" | "desc";
