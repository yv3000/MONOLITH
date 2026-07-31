import type { RcloneAuth } from "./types";

/** Singleton client for the random per-session rclone RC endpoint. */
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

  /** POST JSON to `<url>/<endpoint>`. Throws on non-2xx. */
  async call<T = unknown>(
    endpoint: string,
    params: Record<string, unknown> = {},
    signal?: AbortSignal,
  ): Promise<T> {
    if (!this.auth) throw new Error("rclone daemon not connected");
    const credentials = btoa(`${this.auth.user}:${this.auth.password}`);
    const response = await fetch(`${this.auth.url}/${endpoint}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Basic ${credentials}`,
      },
      body: JSON.stringify(params),
      signal,
    });

    if (!response.ok) {
      let message = `RC API ${response.status} ${response.statusText}`;
      try {
        const body = (await response.json()) as { error?: string };
        if (body.error) message = body.error;
      } catch {
        // The HTTP status remains useful when rclone returned non-JSON.
      }
      throw new Error(message);
    }
    return (await response.json()) as T;
  }
}

export const rcloneClient = new RcloneClient();
export default rcloneClient;
export type { RcloneAuth };
