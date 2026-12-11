/** Auth credentials for rclone RC API, generated fresh each daemon start. */
export interface RcloneAuth {
  url: string;
  user: string;
  password: string;
}

export interface RcloneFile {
  ID?: string;
  IsDir: boolean;
  MimeType?: string;
  ModTime: string;
  Name: string;
  Path: string;
  Size: number;
  Encrypted?: string;
  Hashes?: Record<string, string>;
  Tier?: string;
}

export interface ListResponse {
  list: RcloneFile[];
}

export interface AboutResponse {
  total?: number;
  used?: number;
  free?: number;
  trashed?: number;
  other?: number;
  objects?: number;
}

export interface RcloneJobStatus {
  id: number;
  group?: string;
  executeId?: string;
  startTime: string;
  endTime?: string;
  duration?: number;
  finished: boolean;
  success: boolean;
  error?: string;
  output?: unknown;
  /** Present on some rclone operations/versions; core/stats is the fallback. */
  progress?: RcloneStats;
}

export interface RcloneStats {
  bytes?: number;
  totalBytes?: number;
  speed?: number;
  eta?: number | null;
  transfers?: number;
  totalTransfers?: number;
  errors?: number;
  checks?: number;
  totalChecks?: number;
  elapsedTime?: number;
}

export interface JobListResponse {
  jobids: number[];
  executeId?: string;
  runningIds?: number[];
  finishedIds?: number[];
}

export type JobStatus = "running" | "success" | "failed" | "stopped";


/** Reduce user input to a safe rclone remote name: [a-z0-9_-]. */
export const sanitizeRemoteName = (text: string) =>
  text.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9_-]/g, "");

/** First free name in `base`, `base-2`, `base-3`, ... */
export function uniqueRemoteName(base: string, existing: string[]): string {
  let name = base;
  for (let n = 2; existing.includes(name); n++) name = `${base}-${n}`;
  return name;
}

/** Remote names from a union `upstreams` (or chunker `remote`) value. */
// ponytail: ignores rclone's quoted upstreams containing spaces; MONOLITH never writes them.
export const parseUnionUpstreams = (upstreams = "") =>
  upstreams.split(/\s+/).map((u) => u.split(":")[0]).filter(Boolean);

/** -1 means an unfinished job is still scanning and has no known total. */
export function transferProgress(
  finished: boolean,
  bytes: number,
  totalBytes: number,
): number {
  if (finished) return 100;
  if (totalBytes <= 0) return -1;
  return Math.min(100, Math.round((bytes / totalBytes) * 100));
}
