import { useQuery } from "@tanstack/react-query";
import { getAbout } from "@/lib/rclone/operations";

/** TanStack Query for `operations/about` — storage stats. */
export function useStorageAbout(provider: string, enabled = true) {
  return useQuery({
    queryKey: ["about", provider],
    queryFn: () => getAbout(provider),
    enabled: enabled && !!provider,
    staleTime: 60_000,
    retry: 1,
  });
}
