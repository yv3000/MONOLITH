import { create } from "zustand";
import { persist } from "zustand/middleware";
import { getAbout, getRemoteConfig, listRemotes } from "@/lib/rclone/operations";
import { providerColor } from "@/lib/utils/colors";
import { parseUnionUpstreams } from "@/lib/rclone/types";
import type { CloudProvider } from "@/types/provider";

export const PROVIDER_META: Record<
  string,
  { name: string; icon: string; auth: "oauth" | "keys" | "password" | "url" }
> = {
  drive: { name: "Google Drive", icon: "cloud", auth: "oauth" },
  dropbox: { name: "Dropbox", icon: "package", auth: "oauth" },
  onedrive: { name: "OneDrive", icon: "cloud-snow", auth: "oauth" },
  box: { name: "Box", icon: "box", auth: "oauth" },
  mega: { name: "MEGA", icon: "lock", auth: "password" },
  pcloud: { name: "pCloud", icon: "cloud", auth: "oauth" },
  yandex: { name: "Yandex Disk", icon: "cloud", auth: "oauth" },
  chunker: { name: "Combined clouds", icon: "hard-drive", auth: "keys" },
  union: { name: "Cloud pool", icon: "database", auth: "keys" },
};

interface ProviderState {
  providers: CloudProvider[];
  loading: boolean;
  error: string | null;
  fetchProviders: () => Promise<void>;
  refreshAbout: (providerId: string) => Promise<void>;
  refreshAllAbout: () => Promise<void>;
  removeProviderLocal: (id: string) => void;
  updateProvider: (id: string, updates: Partial<CloudProvider>) => void;
}

export const useProviderStore = create<ProviderState>()(
  persist(
    (set, get) => ({
      providers: [],
      loading: false,
      error: null,

      fetchProviders: async () => {
        set({ loading: true, error: null });
        try {
          const remotes = await listRemotes();
          const existing = get().providers;
          const configs = await Promise.all(
            remotes.map((remote) => getRemoteConfig(remote).catch(() => null)),
          );
          const byName = Object.fromEntries(
            remotes.map((remote, index) => [remote, configs[index]]),
          );
          // A combined cloud is a chunker over a union "pool"; the pool stays hidden.
          const poolOf = (remote: string) => {
            const target = parseUnionUpstreams(byName[remote]?.remote)[0];
            return byName[remote]?.type === "chunker" &&
              byName[target]?.type === "union"
              ? target
              : undefined;
          };
          const hidden = new Set(remotes.map(poolOf));
          const providers = remotes
            .filter((remote) => !hidden.has(remote))
            .map((remote): CloudProvider => {
              const previous = existing.find((provider) => provider.id === remote);
              const pool = poolOf(remote);
              const type =
                byName[remote]?.type ||
                previous?.type ||
                Object.keys(PROVIDER_META).find((candidate) =>
                  remote.includes(candidate),
                ) ||
                remote;
              const meta = PROVIDER_META[type] ?? {
                name: remote,
                icon: "cloud",
                auth: "keys" as const,
              };
              return {
                id: remote,
                displayName: previous?.displayName ?? remote,
                type,
                color: providerColor(type),
                icon: meta.icon,
                about: previous?.about,
                lastFetched: previous?.lastFetched,
                pool,
                upstreams:
                  type === "union" || type === "chunker"
                    ? parseUnionUpstreams(byName[pool ?? remote]?.upstreams)
                    : undefined,
              };
            });
          set({ providers, loading: false });
        } catch (error) {
          set({ error: String(error), loading: false });
        }
      },

      refreshAbout: async (providerId) => {
        try {
          const about = await getAbout(providerId);
          set((state) => ({
            providers: state.providers.map((provider) =>
              provider.id === providerId
                ? { ...provider, about, lastFetched: Date.now(), error: undefined }
                : provider,
            ),
          }));
        } catch (error) {
          set((state) => ({
            providers: state.providers.map((provider) =>
              provider.id === providerId
                ? { ...provider, error: String(error) }
                : provider,
            ),
          }));
          console.warn(`failed to get about for ${providerId}:`, error);
        }
      },

      refreshAllAbout: async () => {
        const { providers, refreshAbout } = get();
        await Promise.allSettled(
          providers.map((provider) => refreshAbout(provider.id)),
        );
      },

      removeProviderLocal: (id) =>
        set((state) => ({
          providers: state.providers.filter((provider) => provider.id !== id),
        })),

      updateProvider: (id, updates) =>
        set((state) => ({
          providers: state.providers.map((provider) =>
            provider.id === id ? { ...provider, ...updates } : provider,
          ),
        })),
    }),
    {
      name: "monolith-providers",
      partialize: (state) => ({
        providers: state.providers.map(
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          ({ about: _about, lastFetched: _lastFetched, error: _error, ...stable }) =>
            stable,
        ),
      }),
    },
  ),
);
