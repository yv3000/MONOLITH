import { X, AlertCircle, CheckCircle2, StopCircle } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { useJobStore } from "@/stores/jobStore";
import { formatBytes, formatEta, formatSpeed } from "@/lib/utils/filesize";
import type { TransferJob } from "@/types/job";
import { cn } from "@/lib/utils";

interface JobItemProps {
  job: TransferJob;
  /** Compact = floating panel, full = jobs route */
  variant?: "compact" | "full";
}

const TYPE_LABEL: Record<TransferJob["type"], string> = {
  copy: "Copy",
  move: "Move",
  upload: "Upload",
  download: "Download",
  delete: "Delete",
  sync: "Sync",
};

export default function JobItem({ job, variant = "compact" }: JobItemProps) {
  const stopTransferJob = useJobStore((s) => s.stopTransferJob);
  const removeJob = useJobStore((s) => s.removeJob);

  const StatusIcon =
    job.status === "success"
      ? CheckCircle2
      : job.status === "failed"
        ? AlertCircle
        : job.status === "stopped"
          ? StopCircle
          : null;

  const statusColor =
    job.status === "success"
      ? "text-emerald-500"
      : job.status === "failed"
        ? "text-destructive"
        : job.status === "stopped"
          ? "text-amber-500"
          : "text-primary";

  return (
    <div
      className={cn(
        "px-4 py-3 border-b border-border last:border-0",
        variant === "full" && "rounded-md border bg-card",
      )}
    >
      <div className="flex items-start justify-between gap-2 mb-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium">{TYPE_LABEL[job.type]}</span>
            {StatusIcon && <StatusIcon className={cn("h-3 w-3", statusColor)} />}
          </div>
          <p className="text-xs text-muted-foreground truncate" title={job.srcPath}>
            {job.srcProvider ? `${job.srcProvider}:` : ""}
            {job.srcPath}
          </p>
          {job.dstPath && (
            <p className="text-xs text-muted-foreground truncate" title={job.dstPath}>
              → {job.dstProvider ? `${job.dstProvider}:` : ""}{job.dstPath}
            </p>
          )}
        </div>
        {job.status === "running" ? (
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6 shrink-0"
            onClick={() => void stopTransferJob(job.id)}
            title="Cancel"
          >
            <X className="h-3 w-3" />
          </Button>
        ) : (
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6 shrink-0 opacity-50 hover:opacity-100"
            onClick={() => removeJob(job.id)}
            title="Remove from list"
          >
            <X className="h-3 w-3" />
          </Button>
        )}
      </div>

      {job.status === "running" && (
        <>
          {job.progress === -1 ? (
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div className="h-full w-1/3 rounded-full bg-primary animate-indeterminate-bar" />
            </div>
          ) : (
            <Progress value={job.progress} className="h-1.5" />
          )}
          <div className="flex justify-between mt-1">
            <span className="text-xs text-muted-foreground">
              {job.bytesTransferred ? formatBytes(job.bytesTransferred) : "0 B"}
              {job.totalBytes ? ` / ${formatBytes(job.totalBytes)}` : ""}
              {job.progress >= 0 ? ` · ${job.progress}%` : " · scanning…"}
            </span>
            <span className="text-xs text-muted-foreground">
              {job.speed ? formatSpeed(job.speed) : ""}
              {job.eta != null && job.eta > 0 ? ` · ${formatEta(job.eta)}` : ""}
            </span>
          </div>
        </>
      )}

      {job.status === "running" && job.error && (
        <p className="text-xs text-destructive mt-1 line-clamp-2">{job.error}</p>
      )}

      {job.status === "failed" && job.error && (
        <p className="text-xs text-destructive mt-1 line-clamp-2">{job.error}</p>
      )}
    </div>
  );
}
