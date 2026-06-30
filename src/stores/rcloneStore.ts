import { create } from "zustand";
import rcloneClient from "@/lib/rclone/client";
import { getRcloneAuth } from "@/lib/tauri/daemon";
import {
  onDaemonError,
  onDaemonReady,
  onRcloneAuth,
} from "@/lib/tauri/events";
import type { RcloneAuth } from "@/lib/rclone/types";

interface RcloneState {
  isRunning: boolean;
  isConnecting: boolean;
  error: string | null;
  version: string | null;
  auth: RcloneAuth | null;

  setRunning: (running: boolean) => void;
  setConnecting: (connecting: boolean) => void;
  setError: (error: string | null) => void;
  setAuth: (auth: RcloneAuth | null) => void;
  /** Wire up Tauri event listeners + poll for existing auth. */
  initialize: () => Promise<void>;
}

// Module-level handles so re-initialization (HMR / retry) cleans up cleanly.
let unlisteners: Array<() => void> = [];
let authPoll: ReturnType<typeof setInterval> | null = null;

function clearAuthPoll() {
  if (authPoll) {
    clearInterval(authPoll);
    authPoll = null;
  }
}

export const useRcloneStore = create<RcloneState>((set, get) => ({
  isRunning: false,
  isConnecting: true,
  error: null,
  version: null,
  auth: null,

  setRunning: (running) => set({ isRunning: running }),
  setConnecting: (isConnecting) => set({ isConnecting }),
  setError: (error) => set({ error }),
  setAuth: (auth) => {
    rcloneClient.setAuth(auth);
    set({ auth });
  },

  initialize: async () => {
    set({ isConnecting: true, error: null });

    const applyAuth = (auth: RcloneAuth) => {
      rcloneClient.setAuth(auth);
      set({ auth, isRunning: true, isConnecting: false, error: null });
      clearAuthPoll();
    };

    // Tear down any previous registration before re-attaching.
    unlisteners.forEach((u) => u());
    unlisteners = [];
    clearAuthPoll();

    // Attach listeners FIRST (and await them) so the `rclone:auth` event can't
    // slip past before we're listening.
    unlisteners.push(await onRcloneAuth(applyAuth));
    unlisteners.push(
      await onDaemonReady(() => set({ isRunning: true, isConnecting: false })),
    );
    unlisteners.push(
      await onDaemonError((err) =>
        set({ error: err, isConnecting: false, isRunning: false }),
      ),
    );

    // The event may have fired during daemon startup before listeners attached.
    // Poll getRcloneAuth for up to ~15s as a fallback (startup can lag).
    let attempts = 0;
    const maxAttempts = 75; // 75 * 200ms = 15s
    authPoll = setInterval(async () => {
      attempts += 1;
      if (get().auth) {
        clearAuthPoll();
        return;
      }
      try {
        const auth = await getRcloneAuth();
        if (auth && !get().auth) applyAuth(auth);
      } catch {
        /* daemon still starting — keep polling */
      }
      if (attempts >= maxAttempts) {
        clearAuthPoll();
        // Don't hard-fail blindly: only surface an error if we're still
        // connecting with no auth, so the Setup screen can offer a retry.
        if (!get().auth && get().isConnecting) {
          set({
            isConnecting: false,
            error:
              "rclone daemon did not report ready in time. Click Retry, or confirm the rclone binary is in src-tauri/binaries/.",
          });
        }
      }
    }, 200);
  },
}));
