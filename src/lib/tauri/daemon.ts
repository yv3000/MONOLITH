import { invoke } from "@tauri-apps/api/core";
import type { RcloneAuth } from "@/lib/rclone/types";

/** Trigger backend to (re)start the rclone daemon. */
export function startDaemon(): Promise<{
  success: boolean;
  url: string;
  user: string;
  password: string;
}> {
  return invoke("start_rclone_daemon");
}

/** Stop the rclone daemon. */
export function stopDaemon(): Promise<boolean> {
  return invoke("stop_rclone_daemon");
}

/** Get current daemon status (live healthcheck). */
export function getDaemonStatus(): Promise<{
  running: boolean;
  version?: string;
  url?: string;
}> {
  return invoke("get_daemon_status");
}

/** Get bundled rclone version string. */
export function getRcloneVersion(): Promise<string> {
  return invoke("get_rclone_version");
}

/** Get current RC auth (returns null if daemon hasn't started). */
export function getRcloneAuth(): Promise<RcloneAuth | null> {
  return invoke("get_rclone_auth");
}

/** Spawn rclone OAuth flow for a provider type, system browser opens. */
export function addProviderOAuth(
  providerType: string,
  remoteName: string,
): Promise<{ success: boolean; remote: string; response?: unknown }> {
  return invoke("add_provider_oauth", { providerType, remoteName });
}

/** Add provider via API keys (S3/B2/R2/etc). */
export function addProviderKeys(
  providerType: string,
  remoteName: string,
  parameters: Record<string, unknown>,
): Promise<unknown> {
  return invoke("add_provider_keys", { providerType, remoteName, parameters });
}

/** Remove a configured remote. */
export function removeProvider(remoteName: string): Promise<boolean> {
  return invoke("remove_provider", { remoteName });
}

/** Get raw config for a remote. */
export function getProviderConfig(remoteName: string): Promise<unknown> {
  return invoke("get_provider_config", { remoteName });
}

/** Upload a local file. Returns jobid. */
export function uploadFile(
  localPath: string,
  dstFs: string,
  dstRemote: string,
): Promise<number> {
  return invoke("upload_file", { localPath, dstFs, dstRemote });
}

/**
 * Download a remote file into a local directory. Returns jobid.
 *
 * `dstName` (optional) overrides the saved file name — used by the save dialog
 * so the file lands with the name the user chose.
 */
export function downloadFile(
  srcFs: string,
  srcRemote: string,
  localDir: string,
  dstName?: string,
): Promise<number> {
  return invoke("download_file", { srcFs, srcRemote, localDir, dstName });
}

/** Persist app settings (free-form JSON). */
export function saveSettings(settings: unknown): Promise<boolean> {
  return invoke("save_settings", { settings });
}

/** Read app settings. */
export function getSettings<T = unknown>(): Promise<T> {
  return invoke("get_settings");
}
