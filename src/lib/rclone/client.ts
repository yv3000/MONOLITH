import type { RcloneAuth } from "./types";

/**
 * Singleton client for the rclone RC API. Frontend talks directly to
 * `http://127.0.0.1:5572` once the Tauri backend gives us auth credentials.
 */
class RcloneClient {
  private auth: RcloneAuth | null = null;

  setAuth(auth: RcloneAuth | null): void {
    this.auth = auth;
  }

  getAuth(): RcloneAuth | null {
    return this.auth;
  }

  isReady(): boolean {
    return this.auth !== null;
  }

  /** POST a JSON body to `<url>/<endpoint>`. Throws on non-2xx. */
  async call<T = unknown>(
    endpoint: string,
    params: Record<string, unknown> = {},
  ): Promise<T> {
    if (!this.auth) {
      throw new Error("rclone daemon not connected");
    }
    const credentials = btoa(`${this.auth.user}:${this.auth.password}`);
    const res = await fetch(`${this.auth.url}/${endpoint}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Basic ${credentials}`,
      },
      body: JSON.stringify(params),
    });

    if (!res.ok) {
      let errMsg = `RC API ${res.status} ${res.statusText}`;
      try {
        const j = (await res.json()) as { error?: string };
        if (j.error) errMsg = j.error;
      } catch {
        /* ignore */
      }
      throw new Error(errMsg);
    }

    return (await res.json()) as T;
  }
}

export const rcloneClient = new RcloneClient();
export default rcloneClient;
export type { RcloneAuth };
