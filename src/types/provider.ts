import type { AboutResponse, RcloneFile } from "@/lib/rclone/types";

export interface CloudProvider {
  /** rclone remote name, e.g. `gdrive` */
  id: string;
  /** display name shown in UI, defaults to `id` */
  displayName: string;
  /** rclone backend type, e.g. `drive`, `dropbox`, `s3` */
  type: string;
  /** Hex color for UI accents */
  color: string;
  /** Lucide icon name */
  icon: string;
  /** Latest storage stats */
  about?: AboutResponse;
  lastFetched?: number;
  error?: string;
}

export type { RcloneFile, AboutResponse };
