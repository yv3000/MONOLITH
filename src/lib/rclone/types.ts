/** Auth credentials for rclone RC API, generated fresh each daemon start. */
export interface RcloneAuth {
  url: string;
  user: string;
  password: string;
}

/** Single file/dir entry returned by `operations/list`. */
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

/** Result of `operations/about` — total/used/free in bytes (fields may be absent). */
export interface AboutResponse {
  total?: number;
  used?: number;
  free?: number;
  trashed?: number;
  other?: number;
  objects?: number;
}

/** Job status response from `job/status`. */
export interface RcloneJobStatus {
  id: number;
  group?: string;
  startTime: string;
  endTime?: string;
  duration?: number;
  finished: boolean;
  success: boolean;
  error?: string;
  output?: {
    stats?: RcloneStats;
  };
}

/** Transfer stats nested inside job output (snake_case shape varies, RC uses camelCase). */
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
  executeId?: number[];
}

export type JobStatus = "running" | "success" | "failed" | "stopped";
