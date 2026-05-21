import { format } from "date-fns";
import { useJobStore } from "@/stores/jobStore";
import { CheckCircle2, AlertCircle, StopCircle, ArrowRightLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatBytes } from "@/lib/utils/filesize";
import type { TransferJob } from "@/types/job";

const ICON: Record<TransferJob["status"], React.ComponentType<{ className?: string }>> = {
  running: ArrowRightLeft,
  success: CheckCircle2,
  failed: AlertCircle,
  stopped: StopCircle,
};

const COLOR: Record<TransferJob["status"], string> = {
  running: "text-primary",
  success: "text-emerald-500",
  failed: "text-destructive",
  stopped: "text-amber-500",
};

export default function RecentFiles() {
  const jobs = useJobStore((s) => s.jobs);

  if (jobs.length === 0) {
    return (
      <div className="rounded-lg border border-border bg-card p-4">
        <h3 className="text-sm font-semibold mb-3">Recent activity</h3>
        <p className="text-sm text-muted-foreground py-6 text-center">
          Your transfers will show up here.
        </p>
      </div>
    );
  }

  const recent = jobs.slice(0, 8);

  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <h3 className="text-sm font-semibold mb-3">Recent activity</h3>
      <div className="space-y-2">
        {recent.map((j) => {
          const Icon = ICON[j.status];
          return (
            <div
              key={j.id}
              className="flex items-center gap-3 px-2 py-1.5 rounded-md hover:bg-accent/50 transition-colors"
            >
              <Icon className={cn("h-4 w-4 shrink-0", COLOR[j.status])} />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">
                  {j.type.charAt(0).toUpperCase() + j.type.slice(1)}: {j.srcPath}
                </p>
                <p className="text-xs text-muted-foreground">
                  {j.totalBytes ? formatBytes(j.totalBytes) : "—"}
                  {j.completedAt &&
                    ` · ${format(new Date(j.completedAt), "p")}`}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
