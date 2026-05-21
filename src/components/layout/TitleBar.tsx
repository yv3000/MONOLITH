import { useEffect, useState } from "react";
import { Minus, Square, X, Copy } from "lucide-react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Custom title bar (window decorations are off; we draw our own). */
export default function TitleBar() {
  const [isMaximized, setIsMaximized] = useState(false);

  useEffect(() => {
    const w = getCurrentWindow();
    let unlisten: (() => void) | undefined;

    void (async () => {
      try {
        setIsMaximized(await w.isMaximized());
        unlisten = await w.onResized(async () => {
          setIsMaximized(await w.isMaximized());
        });
      } catch {
        /* not in tauri context */
      }
    })();

    return () => unlisten?.();
  }, []);

  const handleMinimize = () => void getCurrentWindow().minimize().catch(() => {});
  const handleMaxToggle = () =>
    void getCurrentWindow().toggleMaximize().catch(() => {});
  const handleClose = () => void getCurrentWindow().close().catch(() => {});

  return (
    <div
      data-tauri-drag-region
      className={cn(
        "h-9 shrink-0 flex items-center justify-between bg-background border-b border-border select-none",
      )}
    >
      <div
        data-tauri-drag-region
        className="flex-1 px-4 text-xs font-medium text-muted-foreground"
      >
        NimbusHer
      </div>

      <div className="flex items-center h-full">
        <Button
          variant="ghost"
          size="icon"
          onClick={handleMinimize}
          className="h-9 w-12 rounded-none"
        >
          <Minus className="h-3.5 w-3.5" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={handleMaxToggle}
          className="h-9 w-12 rounded-none"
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
          onClick={handleClose}
          className="h-9 w-12 rounded-none hover:bg-destructive hover:text-destructive-foreground"
        >
          <X className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}
