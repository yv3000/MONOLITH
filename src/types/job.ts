export type JobStatus = "running" | "success" | "failed" | "stopped";

export type JobType =
  | "copy"
  | "move"
  | "upload"
  | "download"
  | "delete"
  | "sync";

export interface TransferJob {
  id: number;
  type: JobType;
  /** Source path including provider prefix where applicable */
  srcPath: string;
  dstPath?: string;
  srcProvider?: string;
  dstProvider?: string;
  status: JobStatus;
  progress: number; // -1 = indeterminate, otherwise 0..100
  speed?: number; // bytes/sec
  eta?: number; // seconds
  bytesTransferred?: number;
  totalBytes?: number;
  error?: string;
  startedAt: number;
  completedAt?: number;
}
