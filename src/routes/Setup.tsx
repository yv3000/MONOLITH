import { useState } from "react";
import { AlertCircle, Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useRcloneStore } from "@/stores/rcloneStore";
import { startDaemon } from "@/lib/tauri/daemon";

/** Shown when rclone daemon failed to start (missing binary, port conflict, etc). */
export default function Setup() {
  const error = useRcloneStore((s) => s.error);
  const setError = useRcloneStore((s) => s.setError);
  const setRunning = useRcloneStore((s) => s.setRunning);
  const setConnecting = useRcloneStore((s) => s.setConnecting);
  const [retrying, setRetrying] = useState(false);

  const retry = async () => {
    setRetrying(true);
    setError(null);
    setConnecting(true);
    try {
      await startDaemon();
      setRunning(true);
    } catch (e) {
      setError(String(e));
    } finally {
      setConnecting(false);
      setRetrying(false);
    }
  };

  return (
    <div className="flex h-screen items-center justify-center bg-background p-6">
      <div className="max-w-md text-center space-y-4">
        <div className="w-16 h-16 mx-auto rounded-full bg-destructive/10 flex items-center justify-center">
          <AlertCircle className="h-8 w-8 text-destructive" />
        </div>
        <h1 className="text-xl font-semibold">rclone daemon not running</h1>
        <p className="text-sm text-muted-foreground">
          NimbusHer needs the bundled rclone binary to function. Make sure
          you've placed the binary for your platform in{" "}
          <code className="text-xs px-1.5 py-0.5 rounded bg-muted">
            src-tauri/binaries/
          </code>
          .
        </p>

        {error && (
          <div className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-left text-xs font-mono text-destructive">
            {error}
          </div>
        )}

        <Button onClick={retry} disabled={retrying}>
          {retrying ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="h-4 w-4" />
          )}
          Retry
        </Button>

        <p className="text-xs text-muted-foreground">
          See the project README for binary download instructions.
        </p>
      </div>
    </div>
  );
}
