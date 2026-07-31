import { create } from "zustand";
import { persist } from "zustand/middleware";
import { getSettings, saveSettings } from "@/lib/tauri/daemon";
import {
  DEFAULT_SETTINGS,
  type AppSettings,
  type RoutingRule,
} from "@/types/settings";

interface SettingsState extends AppSettings {
  hydrated: boolean;
  load: () => Promise<void>;
  update: (patch: Partial<AppSettings>) => Promise<void>;
  addRule: (rule: Omit<RoutingRule, "id">) => Promise<void>;
  removeRule: (id: string) => Promise<void>;
  toggleRule: (id: string) => Promise<void>;
}

let saveQueue: Promise<unknown> = Promise.resolve();
let loadInFlight: Promise<Partial<AppSettings>> | null = null;
let settingsRevision = 0;

function snapshot(state: SettingsState): AppSettings {
  return {
    theme: state.theme,
    defaultProvider: state.defaultProvider,
    routingRules: state.routingRules,
    confirmDelete: state.confirmDelete,
    showHidden: state.showHidden,
  };
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set, get) => ({
      ...DEFAULT_SETTINGS,
      hydrated: false,

      load: async () => {
        const revision = settingsRevision;
        try {
          loadInFlight ??= getSettings<Partial<AppSettings>>().finally(() => {
            loadInFlight = null;
          });
          const saved = await loadInFlight;
          if (settingsRevision === revision) {
            set({ ...DEFAULT_SETTINGS, ...saved, hydrated: true });
          } else {
            set({ hydrated: true });
          }
        } catch (error) {
          console.warn("settings load failed, using local/default state:", error);
          set({ hydrated: true });
        }
      },

      update: async (patch) => {
        settingsRevision += 1;
        set(patch);
        const settings = snapshot(get());
        saveQueue = saveQueue
          .catch(() => undefined)
          .then(() => saveSettings(settings));
        try {
          await saveQueue;
        } catch (error) {
          console.warn("settings save failed; local state remains available:", error);
        }
      },

      addRule: async (rule) => {
        await get().update({
          routingRules: [
            ...get().routingRules,
            { ...rule, id: crypto.randomUUID() },
          ],
        });
      },

      removeRule: async (id) => {
        await get().update({
          routingRules: get().routingRules.filter((rule) => rule.id !== id),
        });
      },

      toggleRule: async (id) => {
        await get().update({
          routingRules: get().routingRules.map((rule) =>
            rule.id === id ? { ...rule, enabled: !rule.enabled } : rule,
          ),
        });
      },
    }),
    {
      name: "monolith-settings",
      partialize: (state) => snapshot(state),
    },
  ),
);
