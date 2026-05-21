/** Join path segments with `/`, dropping empties and collapsing duplicates. */
export function joinPath(...parts: string[]): string {
  return parts
    .filter(Boolean)
    .map((p, i) =>
      i === 0 ? p.replace(/\/+$/, "") : p.replace(/^\/+|\/+$/g, ""),
    )
    .filter(Boolean)
    .join("/");
}

/** Get parent directory of a path (returns "" for top-level). */
export function dirname(path: string): string {
  const trimmed = path.replace(/\/+$/, "");
  const idx = trimmed.lastIndexOf("/");
  return idx <= 0 ? "" : trimmed.slice(0, idx);
}

/** Get final segment of a path. */
export function basename(path: string): string {
  const trimmed = path.replace(/\/+$/, "");
  const idx = trimmed.lastIndexOf("/");
  return idx < 0 ? trimmed : trimmed.slice(idx + 1);
}

/** Split a path into breadcrumb segments (`["foo", "bar", "baz"]`). */
export function breadcrumbs(path: string): string[] {
  return path.split("/").filter(Boolean);
}

/** Get file extension (without the dot, lowercased). */
export function extname(path: string): string {
  const base = basename(path);
  const idx = base.lastIndexOf(".");
  return idx <= 0 ? "" : base.slice(idx + 1).toLowerCase();
}
