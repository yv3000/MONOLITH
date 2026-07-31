import { useEffect, useState } from "react";
import { Copy, Minus, Square, X } from "lucide-react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Button } from "@/components/ui/button";

export default function TitleBar() {
  const [isMaximized, setIsMaximized] = useState(false);

  useEffect(() => {
    const window = getCurrentWindow();
    let disposed = false;
    let unlisten: (() => void) | undefined;
    void (async () => {
      try {
        const maximized = await window.isMaximized();
        if (!disposed) setIsMaximized(maximized);
        const dispose = await window.onResized(async () => {
          const next = await window.isMaximized();
          if (!disposed) setIsMaximized(next);
        });
        if (disposed) dispose();
        else unlisten = dispose;
      } catch {
        // Browser-only rendering has no Tauri window.
      }
    })();
    return () => {
      disposed = true;
      unlisten?.();
    };
  }, []);

  return (
    <div
      data-tauri-drag-region
      className="h-9 shrink-0 flex items-center justify-between bg-background border-b border-border select-none"
    >
      <div
        data-tauri-drag-region
        className="flex-1 px-4 text-xs font-medium text-muted-foreground"
      >
        MONOLITH
      </div>
      <div className="flex items-center h-full">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => void getCurrentWindow().minimize().catch(() => undefined)}
          className="h-9 w-12 rounded-none"
          aria-label="Minimize window"
        >
          <Minus className="h-3.5 w-3.5" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={() =>
            void getCurrentWindow().toggleMaximize().catch(() => undefined)
          }
          className="h-9 w-12 rounded-none"
          aria-label={isMaximized ? "Restore window" : "Maximize window"}
        >
          {isMaximized ? (
            <Copy className="h-3 w-3" />
          ) : (
            <Square className="h-3 w-3" />
          )}
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => void getCurrentWindow().close().catch(() => undefined)}
          className="h-9 w-12 rounded-none hover:bg-destructive hover:text-destructive-foreground"
          aria-label="Close window"
        >
          <X className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}
