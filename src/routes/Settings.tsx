import { useEffect, useState } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSettingsStore } from "@/stores/settingsStore";
import { useProviderStore } from "@/stores/providerStore";
import { useRcloneStore } from "@/stores/rcloneStore";
import { getRcloneVersion } from "@/lib/tauri/daemon";
import type { RuleConditionType } from "@/types/settings";
import { cn } from "@/lib/utils";

const CONDITION_LABELS: Record<RuleConditionType, string> = {
  extension: "Extension is",
  size_gt: "Size > (MB)",
  size_lt: "Size < (MB)",
  name_contains: "Name contains",
  folder: "Folder is",
};

const CONDITION_OPTIONS = Object.keys(CONDITION_LABELS) as RuleConditionType[];

const THEMES: Array<{ id: "light" | "dark" | "system"; label: string }> = [
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
  { id: "system", label: "System" },
];

export default function Settings() {
  const settings = useSettingsStore();
  const providers = useProviderStore((s) => s.providers);
  const auth = useRcloneStore((s) => s.auth);
  const [rcloneVersion, setRcloneVersion] = useState<string | null>(null);

  // Routing-rule inline form state
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [condType, setCondType] = useState<RuleConditionType>("extension");
  const [condValue, setCondValue] = useState("");
  const [target, setTarget] = useState("");

  useEffect(() => {
    void getRcloneVersion()
      .then(setRcloneVersion)
      .catch(() => setRcloneVersion("unknown"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startAdding = () => {
    setName("");
    setCondType("extension");
    setCondValue("");
    setTarget(providers[0]?.id ?? "");
    setAdding(true);
  };

  const submitRule = async () => {
    if (!name.trim() || !condValue.trim() || !target) return;
    const isSize = condType === "size_gt" || condType === "size_lt";
    await settings.addRule({
      name: name.trim(),
      condition: {
        type: condType,
        value: isSize ? Number(condValue) : condValue.trim(),
      },
      targetProvider: target,
      priority: settings.routingRules.length,
      enabled: true,
    });
    setAdding(false);
  };

  const inputCls =
    "h-9 rounded-md border border-input bg-background px-2 text-sm outline-none focus:ring-2 focus:ring-ring";

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <header>
        <h1 className="text-xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          App preferences and routing rules
        </p>
      </header>

      {/* Appearance / theme — BUG 15 */}
      <section className="rounded-lg border border-border bg-card p-4 space-y-3">
        <h2 className="text-sm font-semibold">Appearance</h2>
        <div className="flex items-center justify-between">
          <span className="text-sm">Theme</span>
          <div
            className="inline-flex rounded-md border border-border p-0.5"
            role="group"
            aria-label="Theme"
          >
            {THEMES.map((t) => (
              <button
                type="button"
                key={t.id}
                aria-pressed={settings.theme === t.id}
                onClick={() => void settings.update({ theme: t.id })}
                className={cn(
                  "px-3 py-1 text-xs rounded transition-colors",
                  settings.theme === t.id
                    ? "bg-accent text-accent-foreground font-medium"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </section>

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
      </section>

      {/* Smart upload routing — BUG 12 */}
      <section className="rounded-lg border border-border bg-card p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">Smart upload routing</h2>
          <Button
            size="sm"
            variant="outline"
            onClick={startAdding}
            disabled={adding || providers.length === 0}
          >
            <Plus className="h-4 w-4" />
            Add rule
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          Define rules that suggest a target cloud for uploads by file size,
          extension, name, or folder. Higher rules win ties.
        </p>

        {providers.length === 0 && (
          <p className="text-xs text-muted-foreground py-2">
            Connect a cloud first to create routing rules.
          </p>
        )}

        {adding && (
          <div className="rounded-md border border-border p-3 space-y-3 bg-muted/30">
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label htmlFor="rule-name" className="text-xs text-muted-foreground">
                  Rule name
                </label>
                <Input
                  id="rule-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Big videos to pCloud"
                  className="h-9"
                />
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="rule-target"
                  className="text-xs text-muted-foreground"
                >
                  Target cloud
                </label>
                <select
                  id="rule-target"
                  value={target}
                  onChange={(e) => setTarget(e.target.value)}
                  className={cn(inputCls, "w-full")}
                >
                  {providers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.displayName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="rule-condition"
                  className="text-xs text-muted-foreground"
                >
                  Condition
                </label>
                <select
                  id="rule-condition"
                  value={condType}
                  onChange={(e) =>
                    setCondType(e.target.value as RuleConditionType)
                  }
                  className={cn(inputCls, "w-full")}
                >
                  {CONDITION_OPTIONS.map((c) => (
                    <option key={c} value={c}>
                      {CONDITION_LABELS[c]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label htmlFor="rule-value" className="text-xs text-muted-foreground">
                  Value
                </label>
                <Input
                  id="rule-value"
                  value={condValue}
                  onChange={(e) => setCondValue(e.target.value)}
                  type={
                    condType === "size_gt" || condType === "size_lt"
                      ? "number"
                      : "text"
                  }
                  placeholder={
                    condType === "extension"
                      ? "mp4"
                      : condType === "name_contains"
                        ? "invoice"
                        : condType === "folder"
                          ? "Backups"
                          : "100"
                  }
                  className="h-9"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setAdding(false)}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={() => void submitRule()}
                disabled={!name.trim() || !condValue.trim() || !target}
              >
                Save rule
              </Button>
            </div>
          </div>
        )}

        {settings.routingRules.length === 0 ? (
          !adding && (
            <p className="text-sm text-muted-foreground py-3 text-center">
              No rules yet
            </p>
          )
        ) : (
          <div className="space-y-1">
            {settings.routingRules.map((r) => {
              const targetName =
                providers.find((p) => p.id === r.targetProvider)?.displayName ??
                r.targetProvider;
              return (
                <div
                  key={r.id}
                  className="flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-accent/50"
                >
                  <input
                    type="checkbox"
                    checked={r.enabled}
                    onChange={() => void settings.toggleRule(r.id)}
                    aria-label={`${r.enabled ? "Disable" : "Enable"} rule ${r.name}`}
                    className="h-4 w-4"
                  />
                  <span
                    className={cn(
                      "flex-1 text-sm",
                      !r.enabled && "text-muted-foreground line-through",
                    )}
                  >
                    {r.name}
                    <span className="text-xs text-muted-foreground ml-2">
                      ({CONDITION_LABELS[r.condition.type]} {String(r.condition.value)})
                    </span>
                  </span>
                  <span className="text-xs text-muted-foreground">
                    → {targetName}
                  </span>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-6 w-6"
                    aria-label={`Delete rule ${r.name}`}
                    onClick={() => void settings.removeRule(r.id)}
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="rounded-lg border border-border bg-card p-4 space-y-2">
        <h2 className="text-sm font-semibold">About</h2>
        <div className="text-xs text-muted-foreground space-y-1">
          <p>
            <strong>MONOLITH</strong> v1.0.0
          </p>
          <p>
            <strong>rclone:</strong>{" "}
            {rcloneVersion ?? <Loader2 className="inline h-3 w-3 animate-spin" />}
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
