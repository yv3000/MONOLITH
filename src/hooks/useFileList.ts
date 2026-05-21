import { useQuery } from "@tanstack/react-query";
import { listFiles } from "@/lib/rclone/operations";

/** TanStack Query wrapper for `operations/list`. */
export function useFileList(provider: string, path: string, enabled = true) {
  return useQuery({
    queryKey: ["files", provider, path],
    queryFn: () => listFiles(provider, path),
    enabled: enabled && !!provider,
    staleTime: 15_000,
  });
}
