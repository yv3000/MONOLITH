import { create } from "zustand";
import {
  isPermissionGranted,
  requestPermission,
  sendNotification,
} from "@tauri-apps/plugin-notification";
import { getJobStatus, stopJob } from "@/lib/rclone/operations";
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

/** Fire a system notification when a transfer finishes (best-effort). */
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
        : `${name}: ${error ?? "unknown error"}`,
    });
  } catch (e) {
    console.debug("notification skipped:", e);
  }
}

let pollingInterval: ReturnType<typeof setInterval> | null = null;

export const useJobStore = create<JobState>((set, get) => ({
  jobs: [],
  polling: false,

  addJob: (job) =>
    set((state) => ({
      jobs: [
        { ...job, startedAt: job.startedAt ?? Date.now() } as TransferJob,
        ...state.jobs,
      ],
    })),

  updateJob: (id, updates) =>
    set((state) => ({
      jobs: state.jobs.map((j) => (j.id === id ? { ...j, ...updates } : j)),
    })),

  removeJob: (id) =>
    set((state) => ({ jobs: state.jobs.filter((j) => j.id !== id) })),

  clearCompleted: () =>
    set((state) => ({
      jobs: state.jobs.filter((j) => j.status === "running"),
    })),

  startPolling: () => {
    if (pollingInterval) return;
    set({ polling: true });
    pollingInterval = setInterval(() => {
      void get().pollAllJobs();
    }, 500);
  },

  stopPolling: () => {
    if (pollingInterval) {
      clearInterval(pollingInterval);
      pollingInterval = null;
    }
    set({ polling: false });
  },

  pollAllJobs: async () => {
    const running = get().jobs.filter((j) => j.status === "running");
    if (running.length === 0) return;

    await Promise.allSettled(
      running.map(async (job) => {
        try {
          const status = await getJobStatus(job.id);
          const stats = status.output?.stats ?? {};
          const totalBytes = stats.totalBytes ?? 0;
          const bytes = stats.bytes ?? 0;
          const speed = stats.speed ?? 0;

          // rclone reports totalBytes=0 until it finishes scanning the source,
          // so bytes/totalBytes shows 0% during an active transfer. Use -1 to
          // mean "indeterminate" so the UI can render a moving bar instead.
          const isTransferring = bytes > 0 || speed > 0;
          const progress =
            totalBytes > 0
              ? Math.min(100, Math.round((bytes / totalBytes) * 100))
              : status.finished
                ? 100
                : isTransferring
                  ? -1
                  : 0;

          get().updateJob(job.id, {
            status: status.finished
              ? status.success
                ? "success"
                : "failed"
              : "running",
            error: status.error,
            completedAt: status.finished ? Date.now() : undefined,
            bytesTransferred: bytes,
            totalBytes,
            speed,
            eta: stats.eta ?? undefined,
            progress,
          });

          // `job` is the pre-update snapshot (status "running"), so this fires
          // exactly once on the running → finished transition.
          if (status.finished) {
            void notifyJobComplete(job, status.success, status.error);
          }
        } catch (e) {
          console.warn(`failed to poll job ${job.id}:`, e);
        }
      }),
    );
  },

  stopTransferJob: async (id) => {
    try {
      await stopJob(id);
    } catch (e) {
      console.warn("stopJob failed:", e);
    }
    get().updateJob(id, {
      status: "stopped",
      completedAt: Date.now(),
    });
  },
}));
