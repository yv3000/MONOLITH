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
  /** Wire up Tauri event listeners + try to fetch existing auth. */
  initialize: () => Promise<void>;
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

    // Listen for fresh auth (sent on every daemon start)
    onRcloneAuth((auth) => {
      rcloneClient.setAuth(auth);
      set({ auth, isRunning: true, isConnecting: false, error: null });
    });

    onDaemonReady(() => {
      set({ isRunning: true, isConnecting: false });
    });

    onDaemonError((err) => {
      set({ error: err, isConnecting: false, isRunning: false });
    });

    // If auth was emitted before listener attached, fetch it on demand
    try {
      const auth = await getRcloneAuth();
      if (auth && !get().auth) {
        rcloneClient.setAuth(auth);
        set({ auth, isRunning: true, isConnecting: false });
      }
    } catch (e) {
      // ignore — daemon may not be ready yet
      console.debug("getRcloneAuth not ready yet", e);
    }
  },
}));
