import { create } from "zustand";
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
          const updates: Partial<TransferJob> = {
            status: status.finished
              ? status.success
                ? "success"
                : "failed"
              : "running",
            error: status.error,
            completedAt: status.finished ? Date.now() : undefined,
            bytesTransferred: bytes,
            totalBytes,
            speed: stats.speed,
            eta: stats.eta ?? undefined,
            progress:
              totalBytes > 0
                ? Math.min(100, Math.round((bytes / totalBytes) * 100))
                : status.finished
                  ? 100
                  : 0,
          };
          get().updateJob(job.id, updates);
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
