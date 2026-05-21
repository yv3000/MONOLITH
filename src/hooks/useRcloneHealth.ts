import { useEffect } from "react";
import rcloneClient from "@/lib/rclone/client";
import { useRcloneStore } from "@/stores/rcloneStore";

/** Polls rclone `/rc/noop` every 3s; flips `isRunning` if connection drops. */
export function useRcloneHealth(intervalMs = 3000): void {
  const setRunning = useRcloneStore((s) => s.setRunning);
  const setError = useRcloneStore((s) => s.setError);
  const auth = useRcloneStore((s) => s.auth);

  useEffect(() => {
    if (!auth) return;

    let cancelled = false;
    const tick = async () => {
      try {
        await rcloneClient.call("rc/noop");
        if (!cancelled) {
          setRunning(true);
          setError(null);
        }
      } catch (e) {
        if (!cancelled) {
          setRunning(false);
          setError("rclone daemon disconnected");
        }
      }
    };

    void tick();
    const id = setInterval(tick, intervalMs);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [auth, intervalMs, setRunning, setError]);
}
