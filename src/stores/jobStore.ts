import { create } from "zustand";
import {
  isPermissionGranted,
  requestPermission,
  sendNotification,
} from "@tauri-apps/plugin-notification";
import { getJobStats, getJobStatus, stopJob } from "@/lib/rclone/operations";
import { transferProgress, type RcloneStats } from "@/lib/rclone/types";
import type { TransferJob } from "@/types/job";

interface JobState {
  jobs: TransferJob[];
  polling: boolean;
  addJob: (job: Omit<TransferJob, "startedAt"> & { startedAt?: number }) => void;
  updateJob: (id: number, updates: Partial<TransferJob>) => void;
  removeJob: (id: number) => void;
  clearCompleted: () => void;
  startPolling: () => void;
  stopPolling: () => void;
  pollAllJobs: () => Promise<void>;
  stopTransferJob: (id: number) => Promise<void>;
}

const TYPE_VERB: Record<TransferJob["type"], string> = {
  copy: "Copied",
  move: "Moved",
  upload: "Uploaded",
  download: "Downloaded",
  delete: "Deleted",
  sync: "Synced",
};

async function notifyJobComplete(
  job: TransferJob,
  success: boolean,
  error?: string,
): Promise<void> {
  try {
    let granted = await isPermissionGranted();
    if (!granted) granted = (await requestPermission()) === "granted";
    if (!granted) return;
    const name = job.srcPath.split("/").pop() || job.srcPath || "file";
    sendNotification({
      title: success ? "Transfer complete" : "Transfer failed",
      body: success
        ? `${TYPE_VERB[job.type]} ${name}`
        : `${name}: ${error || "unknown error"}`,
    });
  } catch (error) {
    console.debug("notification skipped:", error);
  }
}

let pollingInterval: ReturnType<typeof setInterval> | null = null;
let pollInFlight = false;

export const useJobStore = create<JobState>((set, get) => ({
  jobs: [],
  polling: false,

  addJob: (job) =>
    set((state) => ({
      jobs: [
        {
          ...job,
          progress:
            job.status === "running" && job.progress === 0 ? -1 : job.progress,
          startedAt: job.startedAt ?? Date.now(),
        } as TransferJob,
        ...state.jobs,
      ],
    })),

  updateJob: (id, updates) =>
    set((state) => ({
      jobs: state.jobs.map((job) =>
        job.id === id ? { ...job, ...updates } : job,
      ),
    })),

  removeJob: (id) =>
    set((state) => ({ jobs: state.jobs.filter((job) => job.id !== id) })),

  clearCompleted: () =>
    set((state) => ({
      jobs: state.jobs.filter((job) => job.status === "running"),
    })),

  startPolling: () => {
    if (pollingInterval) return;
    set({ polling: true });
    pollingInterval = setInterval(() => void get().pollAllJobs(), 500);
  },

  stopPolling: () => {
    if (pollingInterval) {
      clearInterval(pollingInterval);
      pollingInterval = null;
    }
    set({ polling: false });
  },

  pollAllJobs: async () => {
    if (pollInFlight) return;
    const running = get().jobs.filter((job) => job.status === "running");
    if (running.length === 0) return;
    pollInFlight = true;
    try {
      await Promise.allSettled(
        running.map(async (job) => {
          try {
            const status = await getJobStatus(job.id);
            let stats: RcloneStats = status.progress ?? {};
            try {
              stats = await getJobStats(status.group ?? `job/${job.id}`);
            } catch {
              // Some completed/non-transfer jobs have no stats group.
            }

            const totalBytes = stats.totalBytes ?? 0;
            const bytes = stats.bytes ?? 0;
            const progress = transferProgress(
              status.finished,
              bytes,
              totalBytes,
            );
            if (
              get().jobs.find((current) => current.id === job.id)?.status !==
              "running"
            ) {
              return;
            }


            get().updateJob(job.id, {
              status: status.finished
                ? status.success
                  ? "success"
                  : "failed"
                : "running",
              error: status.error || undefined,
              completedAt: status.finished ? Date.now() : undefined,
              bytesTransferred: bytes,
              totalBytes,
              speed: stats.speed ?? 0,
              eta: stats.eta ?? undefined,
              progress,
            });

            if (status.finished) {
              void notifyJobComplete(job, status.success, status.error);
            }
          } catch (error) {
            console.warn(`failed to poll job ${job.id}:`, error);
          }
        }),
      );
    } finally {
      pollInFlight = false;
    }
  },

  stopTransferJob: async (id) => {
    try {
      await stopJob(id);
      get().updateJob(id, {
        status: "stopped",
        completedAt: Date.now(),
        error: undefined,
      });
    } catch (error) {
      console.warn("stopJob failed:", error);
      get().updateJob(id, { error: `Cancel failed: ${String(error)}` });
    }
  },
}));
