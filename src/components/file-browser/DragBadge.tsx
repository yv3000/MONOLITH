import { Copy, FolderInput } from "lucide-react";
import { resolveIsMove, useDragStore } from "@/stores/dragStore";
import { cn } from "@/lib/utils";

/**
 * Floating badge that follows the cursor during a cross-cloud drag and shows
 * whether the drop will MOVE or COPY (based on same/cross provider + Alt).
 * Rendered once at the app root.
 */
export default function DragBadge() {
  const drag = useDragStore((s) => s.drag);
  const targetProvider = useDragStore((s) => s.targetProvider);
  const alt = useDragStore((s) => s.alt);
  const x = useDragStore((s) => s.x);
  const y = useDragStore((s) => s.y);

  if (!drag) return null;

  const known = targetProvider != null;
  const isMove = known
    ? resolveIsMove(drag.sourceProvider === targetProvider, alt)
    : null;

  return (
    <div
      className="pointer-events-none fixed z-[100] -translate-y-1/2 translate-x-4"
      style={{ left: x, top: y }}
    >
      <div
        className={cn(
          "flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium shadow-lg border",
          isMove === null
            ? "bg-background text-muted-foreground border-border"
            : isMove
              ? "bg-primary text-primary-foreground border-primary"
              : "bg-emerald-600 text-white border-emerald-600",
        )}
      >
        {isMove === null ? null : isMove ? (
          <FolderInput className="h-3 w-3" />
        ) : (
          <Copy className="h-3 w-3" />
        )}
        <span>
          {isMove === null ? "Drag to a folder or cloud" : isMove ? "Move" : "Copy"}
        </span>
      </div>
    </div>
  );
}
