import { useEffect } from "react";

export interface ShortcutMap {
  [combo: string]: (e: KeyboardEvent) => void;
}

/** Match key combos like `Ctrl+A`, `Mod+K` (Mod = Ctrl on win/linux, Cmd on mac), `Escape`. */
function comboMatches(combo: string, e: KeyboardEvent): boolean {
  const parts = combo.toLowerCase().split("+").map((s) => s.trim());
  const isMac = typeof navigator !== "undefined" && /Mac/i.test(navigator.platform);
  const requiredKey = parts.pop()!;
  const wantCtrl = parts.includes("ctrl") || (parts.includes("mod") && !isMac);
  const wantMeta = parts.includes("cmd") || parts.includes("meta") || (parts.includes("mod") && isMac);
  const wantShift = parts.includes("shift");
  const wantAlt = parts.includes("alt") || parts.includes("option");

  if (e.ctrlKey !== wantCtrl) return false;
  if (e.metaKey !== wantMeta) return false;
  if (e.shiftKey !== wantShift) return false;
  if (e.altKey !== wantAlt) return false;
  return e.key.toLowerCase() === requiredKey;
}

/** Bind a map of `Combo → handler` to the window. */
export function useKeyboard(shortcuts: ShortcutMap, enabled = true): void {
  useEffect(() => {
    if (!enabled) return;
    const handler = (e: KeyboardEvent) => {
      for (const [combo, fn] of Object.entries(shortcuts)) {
        if (comboMatches(combo, e)) {
          fn(e);
          break;
        }
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [shortcuts, enabled]);
}
