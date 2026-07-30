import { useEffect } from "react";
import { useJobStore } from "@/stores/jobStore";

/**
 * Starts the global 500ms job-polling loop. Returns nothing on purpose:
 * components that render job data subscribe to the store directly (see
 * JobPanel, StatusBar, JobHistory), so this hook deliberately does not
 * subscribe to `jobs`. Its only caller is the app root, and polling replaces
 * the whole `jobs` array on every tick — selecting it here would re-render the
 * entire tree twice a second for the duration of any transfer.
 */
export function useJobPoller(): void {
  const startPolling = useJobStore((s) => s.startPolling);
  const stopPolling = useJobStore((s) => s.stopPolling);

  useEffect(() => {
    startPolling();
    return () => stopPolling();
  }, [startPolling, stopPolling]);
}
