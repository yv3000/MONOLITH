import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Command } from "cmdk";
import { Loader2, Search } from "lucide-react";
import { useUIStore } from "@/stores/uiStore";
import { useProviderStore } from "@/stores/providerStore";
import { searchFiles } from "@/lib/rclone/operations";
import { dirname, fileRoute } from "@/lib/utils/path";
import { formatBytes } from "@/lib/utils/filesize";
import FileIcon from "@/components/file-browser/FileIcon";
import ProviderIcon from "@/components/providers/ProviderIcon";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import type { RcloneFile } from "@/lib/rclone/types";

interface Hit {
  provider: string;
  file: RcloneFile;
}

const SEARCH_TIMEOUT_MS = 8_000;

export default function SearchPalette() {
  const open = useUIStore((state) => state.commandOpen);
  const setOpen = useUIStore((state) => state.setCommandOpen);
  const providers = useProviderStore((state) => state.providers);
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Hit[]>([]);
  const [loading, setLoading] = useState(false);
  const [slowProviders, setSlowProviders] = useState<string[]>([]);
  const [failedProviders, setFailedProviders] = useState<string[]>([]);
  const requestId = useRef(0);

  useEffect(() => {
    if (!open) setQuery("");
  }, [open]);

  useEffect(() => {
    const id = ++requestId.current;
    const controllers: AbortController[] = [];
    const normalized = query.trim();
    setSlowProviders([]);
    setFailedProviders([]);

    if (!open || normalized.length < 2) {
      setResults([]);
      setLoading(false);
      return;
    }

    setResults([]);
    setLoading(true);
    const debounce = window.setTimeout(() => {
      if (providers.length === 0) {
        setLoading(false);
        return;
      }
      let remaining = providers.length;
      for (const provider of providers) {
        const controller = new AbortController();
        controllers.push(controller);
        let timedOut = false;
        const timeout = window.setTimeout(() => {
          timedOut = true;
          controller.abort();
        }, SEARCH_TIMEOUT_MS);

        void searchFiles(provider.id, normalized, controller.signal)
          .then((files) => {
            if (requestId.current !== id) return;
            const hits = files
              .slice(0, 20)
              .map<Hit>((file) => ({ provider: provider.id, file }));
            setResults((current) => [...current, ...hits].slice(0, 100));
          })
          .catch((error: unknown) => {
            if (requestId.current !== id) return;
            if (timedOut) {
              setSlowProviders((current) => [...current, provider.id]);
            } else if (
              !(error instanceof DOMException && error.name === "AbortError")
            ) {
              setFailedProviders((current) => [...current, provider.id]);
            }
          })
          .finally(() => {
            window.clearTimeout(timeout);
            remaining -= 1;
            if (requestId.current === id && remaining === 0) setLoading(false);
          });
      }
    }, 400);

    return () => {
      window.clearTimeout(debounce);
      controllers.forEach((controller) => controller.abort());
    };
  }, [open, providers, query]);

  const grouped = useMemo(() => {
    const groups = new Map<string, Hit[]>();
    for (const hit of results) {
      groups.set(hit.provider, [...(groups.get(hit.provider) ?? []), hit]);
    }
    return Array.from(groups.entries());
  }, [results]);

  if (!open) return null;

  const providerName = (id: string) =>
    providers.find((provider) => provider.id === id)?.displayName ?? id;
  const goto = (hit: Hit) => {
    navigate(fileRoute(hit.provider, dirname(hit.file.Path)));
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="!top-[14%] !translate-y-0 w-[560px] max-w-[92vw] gap-0 overflow-hidden rounded-xl border-border bg-popover p-0 text-popover-foreground shadow-2xl [&>button]:hidden">
        <DialogTitle className="sr-only">Search all clouds</DialogTitle>
        <DialogDescription className="sr-only">
          Search files across every connected cloud provider.
        </DialogDescription>
        <Command
          label="Search all clouds"
          shouldFilter={false}
          className="w-full bg-popover text-popover-foreground"
        >
          <div className="flex items-center gap-2 border-b border-border px-3">
            <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
            <Command.Input
              autoFocus
              value={query}
              onValueChange={setQuery}
              placeholder="Search files across all connected clouds…"
              className="h-11 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
            {loading && (
              <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
            )}
          </div>

          {(slowProviders.length > 0 || failedProviders.length > 0) && (
            <div
              className="border-b border-border px-3 py-1.5 text-[11px] text-muted-foreground"
              role="status"
            >
              Showing partial results.
              {slowProviders.length > 0 &&
                ` Timed out: ${slowProviders.map(providerName).join(", ")}.`}
              {failedProviders.length > 0 &&
                ` Unavailable: ${failedProviders.map(providerName).join(", ")}.`}
            </div>
          )}

          <Command.List className="max-h-[50vh] overflow-y-auto p-1">
            {query.trim().length < 2 ? (
              <div className="py-8 text-center text-xs text-muted-foreground">
                Type at least 2 characters to search {providers.length} cloud
                {providers.length !== 1 ? "s" : ""}.
              </div>
            ) : (
              !loading &&
              results.length === 0 && (
                <Command.Empty className="py-8 text-center text-sm text-muted-foreground">
                  No files found for “{query.trim()}”.
                </Command.Empty>
              )
            )}

            {grouped.map(([providerId, hits]) => {
              const meta = providers.find(
                (provider) => provider.id === providerId,
              );
              return (
                <Command.Group
                  key={providerId}
                  heading={
                    <span className="flex items-center gap-1.5 px-2 py-1 text-xs text-muted-foreground">
                      {meta && (
                        <ProviderIcon
                          icon={meta.icon}
                          color={meta.color}
                          size={14}
                        />
                      )}
                      {meta?.displayName ?? providerId}
                    </span>
                  }
                >
                  {hits.map((hit) => (
                    <Command.Item
                      key={`${hit.provider}:${hit.file.Path}`}
                      value={`${hit.provider}:${hit.file.Path}`}
                      onSelect={() => goto(hit)}
                      className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm aria-selected:bg-accent"
                    >
                      <FileIcon
                        filename={hit.file.Name}
                        isDir={hit.file.IsDir}
                        size={16}
                      />
                      <span className="flex-1 truncate">{hit.file.Name}</span>
                      <span className="max-w-[180px] truncate text-xs text-muted-foreground">
                        {hit.file.Path}
                      </span>
                      {!hit.file.IsDir && (
                        <span className="text-xs tabular-nums text-muted-foreground">
                          {formatBytes(hit.file.Size)}
                        </span>
                      )}
                    </Command.Item>
                  ))}
                </Command.Group>
              );
            })}
          </Command.List>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
