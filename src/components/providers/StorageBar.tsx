import { effectiveUsed, formatBytes, usageRatio } from "@/lib/utils/filesize";
import type { AboutResponse } from "@/lib/rclone/types";
import { cn } from "@/lib/utils";

interface StorageBarProps {
  about?: AboutResponse;
  color?: string;
  /** Show used / total label below the bar */
  showLabels?: boolean;
  className?: string;
}

export default function StorageBar({
  about,
  color = "#4285F4",
  showLabels = true,
  className,
}: StorageBarProps) {
  if (!about || (about.total == null && about.used == null)) {
    return (
      <div className={cn("text-xs text-muted-foreground", className)}>
        Storage info unavailable
      </div>
    );
  }
  const total = about.total ?? 0;
  const used = effectiveUsed(about);
  const ratio = usageRatio(used, total);
  const pct = Math.round(ratio * 100);

  return (
    <div className={cn("w-full", className)}>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <div
          className="h-full transition-all"
          style={{
            width: `${pct}%`,
            backgroundColor: color,
          }}
        />
      </div>
      {showLabels && (
        <div className="mt-1 flex justify-between text-xs text-muted-foreground">
          <span>{formatBytes(used)} used</span>
          <span>{total ? formatBytes(total) : "—"}</span>
        </div>
      )}
    </div>
  );
}
