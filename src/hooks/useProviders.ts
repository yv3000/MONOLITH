import { useEffect } from "react";
import { useProviderStore } from "@/stores/providerStore";
import { useRcloneStore } from "@/stores/rcloneStore";

/** Auto-fetch the providers list when daemon comes online. */
export function useProviders() {
  const providers = useProviderStore((s) => s.providers);
  const loading = useProviderStore((s) => s.loading);
  const error = useProviderStore((s) => s.error);
  const fetchProviders = useProviderStore((s) => s.fetchProviders);
  const refreshAllAbout = useProviderStore((s) => s.refreshAllAbout);
  const isRunning = useRcloneStore((s) => s.isRunning);

  useEffect(() => {
    if (isRunning) {
      void fetchProviders();
    }
  }, [isRunning, fetchProviders]);

  return { providers, loading, error, refresh: fetchProviders, refreshAllAbout };
}
