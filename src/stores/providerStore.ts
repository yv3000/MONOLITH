import { create } from "zustand";
import { persist } from "zustand/middleware";
import { getAbout, getRemoteConfig, listRemotes } from "@/lib/rclone/operations";
import { providerColor } from "@/lib/utils/colors";
import type { CloudProvider } from "@/types/provider";

/** Friendly metadata per rclone backend type. */
export const PROVIDER_META: Record<
  string,
  { name: string; icon: string; auth: "oauth" | "keys" | "password" | "url" }
> = {
  drive:              { name: "Google Drive",       icon: "cloud",         auth: "oauth" },
  dropbox:            { name: "Dropbox",            icon: "package",       auth: "oauth" },
  onedrive:           { name: "OneDrive",           icon: "cloud-snow",    auth: "oauth" },
  s3:                 { name: "Amazon S3",          icon: "database",      auth: "keys" },
  b2:                 { name: "Backblaze B2",       icon: "database",      auth: "keys" },
  box:                { name: "Box",                icon: "box",           auth: "oauth" },
  mega:               { name: "MEGA",               icon: "lock",          auth: "password" },
  pcloud:             { name: "pCloud",             icon: "cloud",         auth: "oauth" },
  ftp:                { name: "FTP Server",         icon: "server",        auth: "password" },
  sftp:               { name: "SFTP Server",        icon: "terminal",      auth: "password" },
  webdav:             { name: "WebDAV",             icon: "globe",         auth: "url" },
  r2:                 { name: "Cloudflare R2",      icon: "cloud",         auth: "keys" },
  azureblob:          { name: "Azure Blob",         icon: "cloud",         auth: "keys" },
  googlecloudstorage: { name: "Google Cloud Storage", icon: "cloud",       auth: "keys" },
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

          // rclone's listremotes doesn't include the backend type, and the
          // remote *name* is user-chosen (e.g. "personal-cloud"), so a name
          // heuristic mislabels remotes. Resolve the real type via config/get
          // for each remote, falling back to the heuristic only on failure.
          const providers: CloudProvider[] = await Promise.all(
            remotes.map(async (remote) => {
              const prev = existing.find((p) => p.id === remote);

              let type = prev?.type ?? remote;
              try {
                const config = await getRemoteConfig(remote);
                if (config?.type) type = config.type;
              } catch {
                type =
                  prev?.type ??
                  Object.keys(PROVIDER_META).find((t) => remote.includes(t)) ??
                  remote;
              }

              const meta = PROVIDER_META[type] ?? {
                name: remote,
                icon: "cloud",
                auth: "keys" as const,
              };

              return {
                id: remote,
                displayName: prev?.displayName ?? meta.name,
                type,
                color: prev?.color ?? providerColor(type),
                icon: prev?.icon ?? meta.icon,
                about: prev?.about,
                lastFetched: prev?.lastFetched,
              };
            }),
          );

          set({ providers, loading: false });
        } catch (e) {
          set({ error: String(e), loading: false });
        }
      },

      refreshAbout: async (providerId) => {
        try {
          const about = await getAbout(providerId);
          set((state) => ({
            providers: state.providers.map((p) =>
              p.id === providerId
                ? { ...p, about, lastFetched: Date.now(), error: undefined }
                : p,
            ),
          }));
        } catch (e) {
          set((state) => ({
            providers: state.providers.map((p) =>
              p.id === providerId ? { ...p, error: String(e) } : p,
            ),
          }));
          console.warn(`failed to get about for ${providerId}:`, e);
        }
      },

      refreshAllAbout: async () => {
        const { providers, refreshAbout } = get();
        await Promise.allSettled(providers.map((p) => refreshAbout(p.id)));
      },

      removeProviderLocal: (id) =>
        set((state) => ({
          providers: state.providers.filter((p) => p.id !== id),
        })),

      updateProvider: (id, updates) =>
        set((state) => ({
          providers: state.providers.map((p) =>
            p.id === id ? { ...p, ...updates } : p,
          ),
        })),
    }),
    {
      name: "nimbusher-providers",
      // Persist only stable, user-facing fields. `about`/`lastFetched`/`error`
      // are volatile (and `about` may be large) — strip them cleanly via
      // destructuring rather than setting `undefined`, then refetch on launch.
      partialize: (state) => ({
        providers: state.providers.map(
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          ({ about: _about, lastFetched: _lf, error: _err, ...rest }) => rest,
        ),
      }),
    },
  ),
);
