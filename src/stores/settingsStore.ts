import { create } from "zustand";
import { persist } from "zustand/middleware";
import { getSettings, saveSettings } from "@/lib/tauri/daemon";
import { DEFAULT_SETTINGS, type AppSettings, type RoutingRule } from "@/types/settings";

interface SettingsState extends AppSettings {
  hydrated: boolean;
  /** Hydrate from disk via Tauri command. */
  load: () => Promise<void>;
  /** Persist to disk + update store. */
  update: (patch: Partial<AppSettings>) => Promise<void>;
  /** Add a new routing rule. */
  addRule: (rule: Omit<RoutingRule, "id">) => Promise<void>;
  removeRule: (id: string) => Promise<void>;
  toggleRule: (id: string) => Promise<void>;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set, get) => ({
      ...DEFAULT_SETTINGS,
      hydrated: false,

      load: async () => {
        try {
          const remote = await getSettings<Partial<AppSettings>>();
          set({ ...DEFAULT_SETTINGS, ...remote, hydrated: true });
        } catch (e) {
          console.warn("settings load failed, using defaults:", e);
          set({ ...DEFAULT_SETTINGS, hydrated: true });
        }
      },

      update: async (patch) => {
        const next = { ...get(), ...patch };
        const { hydrated: _h, load: _l, update: _u, addRule: _a, removeRule: _r, toggleRule: _t, ...persistable } = next;
        try {
          await saveSettings(persistable);
        } catch (e) {
          console.warn("save settings failed:", e);
        }
        set(patch);
      },

      addRule: async (rule) => {
        const newRule: RoutingRule = {
          ...rule,
          id: crypto.randomUUID(),
        };
        const rules = [...get().routingRules, newRule];
        await get().update({ routingRules: rules });
      },

      removeRule: async (id) => {
        const rules = get().routingRules.filter((r) => r.id !== id);
        await get().update({ routingRules: rules });
      },

      toggleRule: async (id) => {
        const rules = get().routingRules.map((r) =>
          r.id === id ? { ...r, enabled: !r.enabled } : r,
        );
        await get().update({ routingRules: rules });
      },
    }),
    {
      name: "nimbusher-settings",
    },
  ),
);
