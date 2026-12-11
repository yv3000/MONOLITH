import type { FileCategory } from "./mime";

/** Tailwind-friendly color hex per provider type. */
export const PROVIDER_COLORS: Record<string, string> = {
  drive: "#4285F4",
  dropbox: "#0061FF",
  onedrive: "#0078D4",
  box: "#0061D5",
  mega: "#D9272E",
  pcloud: "#1DACE8",
  yandex: "#FC3F1D",
  chunker: "#7C3AED",
  union: "#6366F1",
  default: "#6B7280",
};

export function providerColor(type: string): string {
  return PROVIDER_COLORS[type] ?? PROVIDER_COLORS.default;
}

/** File-category accent color (for icons). */
export const CATEGORY_COLORS: Record<FileCategory, string> = {
  image: "#10b981",
  video: "#ef4444",
  audio: "#a855f7",
  document: "#3b82f6",
  spreadsheet: "#16a34a",
  presentation: "#f59e0b",
  archive: "#eab308",
  code: "#06b6d4",
  text: "#64748b",
  pdf: "#dc2626",
  folder: "#fbbf24",
  other: "#94a3b8",
};

export function categoryColor(cat: FileCategory): string {
  return CATEGORY_COLORS[cat];
}
