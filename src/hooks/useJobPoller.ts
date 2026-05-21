import { useEffect } from "react";
import { useJobStore } from "@/stores/jobStore";

/** Starts the global 500ms job-polling loop; returns active/completed split. */
export function useJobPoller() {
  const startPolling = useJobStore((s) => s.startPolling);
  const stopPolling = useJobStore((s) => s.stopPolling);
  const jobs = useJobStore((s) => s.jobs);

  useEffect(() => {
    startPolling();
    return () => stopPolling();
  }, [startPolling, stopPolling]);

  const activeJobs = jobs.filter((j) => j.status === "running");
  const completedJobs = jobs.filter((j) => j.status !== "running");

  return { activeJobs, completedJobs, totalJobs: jobs.length };
}
