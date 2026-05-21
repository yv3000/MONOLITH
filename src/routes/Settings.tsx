import { useEffect, useState } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { useSettingsStore } from "@/stores/settingsStore";
import { useProviderStore } from "@/stores/providerStore";
import { useRcloneStore } from "@/stores/rcloneStore";
import { getRcloneVersion } from "@/lib/tauri/daemon";

export default function Settings() {
  const settings = useSettingsStore();
  const providers = useProviderStore((s) => s.providers);
  const auth = useRcloneStore((s) => s.auth);
  const [rcloneVersion, setRcloneVersion] = useState<string | null>(null);

  useEffect(() => {
    void settings.load();
    void getRcloneVersion()
      .then(setRcloneVersion)
      .catch(() => setRcloneVersion("unknown"));
  }, []);

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <header>
        <h1 className="text-xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          App preferences and routing rules
        </p>
      </header>

      <section className="rounded-lg border border-border bg-card p-4 space-y-3">
        <h2 className="text-sm font-semibold">Behavior</h2>
        <label className="flex items-center justify-between">
          <span className="text-sm">Confirm before deleting</span>
          <input
            type="checkbox"
            checked={settings.confirmDelete}
            onChange={(e) =>
              void settings.update({ confirmDelete: e.target.checked })
            }
            className="h-4 w-4"
          />
        </label>
        <label className="flex items-center justify-between">
          <span className="text-sm">Show hidden files (.dotfiles)</span>
          <input
            type="checkbox"
            checked={settings.showHidden}
            onChange={(e) => void settings.update({ showHidden: e.target.checked })}
            className="h-4 w-4"
          />
        </label>
        <label className="flex items-center justify-between">
          <span className="text-sm">Auto-start rclone daemon on launch</span>
          <input
            type="checkbox"
            checked={settings.autoStartDaemon}
            onChange={(e) =>
              void settings.update({ autoStartDaemon: e.target.checked })
            }
            className="h-4 w-4"
          />
        </label>
      </section>

      <section className="rounded-lg border border-border bg-card p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">Smart upload routing</h2>
          <Button size="sm" variant="outline" disabled>
            + Add rule (coming soon)
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          Automatically route uploads to specific clouds by file size, extension, or name.
        </p>
        {settings.routingRules.length === 0 ? (
          <p className="text-sm text-muted-foreground py-3 text-center">
            No rules yet
          </p>
        ) : (
          <div className="space-y-1">
            {settings.routingRules.map((r) => (
              <div
                key={r.id}
                className="flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-accent/50"
              >
                <span className="flex-1 text-sm">{r.name}</span>
                <span className="text-xs text-muted-foreground">
                  → {r.targetProvider}
                </span>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-6 w-6"
                  onClick={() => void settings.removeRule(r.id)}
                >
                  <Trash2 className="h-3 w-3" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-lg border border-border bg-card p-4 space-y-2">
        <h2 className="text-sm font-semibold">About</h2>
        <div className="text-xs text-muted-foreground space-y-1">
          <p>
            <strong>NimbusHer</strong> v1.0.0
          </p>
          <p>
            <strong>rclone:</strong> {rcloneVersion ?? <Loader2 className="inline h-3 w-3 animate-spin" />}
          </p>
          <p>
            <strong>RC API:</strong>{" "}
            {auth ? `${auth.url} (${auth.user})` : "not running"}
          </p>
          <p>
            <strong>Connected clouds:</strong> {providers.length}
          </p>
        </div>
      </section>
    </div>
  );
}
