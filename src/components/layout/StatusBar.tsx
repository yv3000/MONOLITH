import { Activity, AlertCircle, ArrowRightLeft, CircleCheck } from "lucide-react";
import { useRcloneStore } from "@/stores/rcloneStore";
import { useJobStore } from "@/stores/jobStore";
import { useProviderStore } from "@/stores/providerStore";
import { Button } from "@/components/ui/button";
import { useUIStore } from "@/stores/uiStore";
import { cn } from "@/lib/utils";

export default function StatusBar() {
  const isRunning = useRcloneStore((s) => s.isRunning);
  const error = useRcloneStore((s) => s.error);
  const jobs = useJobStore((s) => s.jobs);
  const providers = useProviderStore((s) => s.providers);
  const toggleJobPanel = useUIStore((s) => s.toggleJobPanel);

  const active = jobs.filter((j) => j.status === "running").length;

  return (
    <footer className="h-7 shrink-0 border-t border-border bg-background flex items-center justify-between px-3 text-xs text-muted-foreground select-none">
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-1.5">
          {error ? (
            <AlertCircle className="h-3 w-3 text-destructive" />
          ) : isRunning ? (
            <CircleCheck className="h-3 w-3 text-emerald-500" />
          ) : (
            <Activity className="h-3 w-3 text-amber-500 animate-pulse" />
          )}
          <span className={cn(error && "text-destructive")}>
            {error ?? (isRunning ? "rclone connected" : "connecting…")}
          </span>
        </div>
        <span>·</span>
        <span>
          {providers.length} cloud{providers.length !== 1 ? "s" : ""}
        </span>
      </div>

      <div className="flex items-center gap-1">
        {active > 0 && (
          <Button
            variant="ghost"
            size="sm"
            className="h-5 px-2 text-xs"
            onClick={toggleJobPanel}
          >
            <ArrowRightLeft className="h-3 w-3" />
            {active} active
          </Button>
        )}
      </div>
    </footer>
  );
}
