/** Format bytes to human-readable string. */
export function formatBytes(bytes: number, decimals = 1): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB", "TB", "PB", "EB"];
  const i = Math.min(
    Math.floor(Math.log(bytes) / Math.log(k)),
    sizes.length - 1,
  );
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(decimals))} ${sizes[i]}`;
}

/**
 * "Real" used bytes that matches what the provider's web UI shows.
 *
 * For Google Drive, rclone splits storage into:
 *   - `used`    = My Drive content
 *   - `other`   = Gmail + Photos + other Google services
 *   - `trashed` = Drive trash
 *   - `free`    = quota left
 *   - `total`   = quota
 *
 * The Drive web UI shows full account usage = `total - free` (or equivalently
 * `used + other + trashed`). We prefer `total - free` because it's exact and
 * provider-agnostic; only fall back to summing parts when `free` is missing.
 */
export function effectiveUsed(about?: {
  used?: number;
  other?: number;
  trashed?: number;
  free?: number;
  total?: number;
}): number {
  if (!about) return 0;
  if (about.total != null && about.free != null) {
    return Math.max(0, about.total - about.free);
  }
  return (about.used ?? 0) + (about.other ?? 0) + (about.trashed ?? 0);
}

/** Format bytes/sec as throughput (e.g. `5.4 MB/s`). */
export function formatSpeed(bytesPerSec: number): string {
  if (!Number.isFinite(bytesPerSec) || bytesPerSec <= 0) return "—";
  return `${formatBytes(bytesPerSec)}/s`;
}

/** Format seconds to human-readable ETA (e.g. `2m 13s`, `1h 4m`). */
export function formatEta(seconds: number | null | undefined): string {
  if (seconds == null || !Number.isFinite(seconds) || seconds < 0) return "—";
  if (seconds < 60) return `${Math.round(seconds)}s`;
  if (seconds < 3600) {
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return s ? `${m}m ${s}s` : `${m}m`;
  }
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return m ? `${h}h ${m}m` : `${h}h`;
}

/** Compute used/total ratio safely. Returns 0..1. */
export function usageRatio(used = 0, total = 0): number {
  if (!total || total <= 0) return 0;
  return Math.min(1, Math.max(0, used / total));
}
