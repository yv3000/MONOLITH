import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import type { RcloneAuth } from "@/lib/rclone/types";

/** Fired when rclone daemon hands off freshly-generated RC auth. */
export function onRcloneAuth(
  cb: (auth: RcloneAuth) => void,
): Promise<UnlistenFn> {
  return listen<RcloneAuth>("rclone:auth", (e) => cb(e.payload));
}

/** Fired when daemon is ready (post-healthcheck). */
export function onDaemonReady(cb: () => void): Promise<UnlistenFn> {
  return listen("rclone:daemon-ready", () => cb());
}

/** Fired when daemon failed to start. */
export function onDaemonError(
  cb: (err: string) => void,
): Promise<UnlistenFn> {
  return listen<string>("rclone:daemon-error", (e) => cb(e.payload));
}
