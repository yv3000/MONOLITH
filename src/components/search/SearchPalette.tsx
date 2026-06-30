import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Command } from "cmdk";
import { Loader2, Search } from "lucide-react";
import { useUIStore } from "@/stores/uiStore";
import { useProviderStore } from "@/stores/providerStore";
import { searchFiles } from "@/lib/rclone/operations";
import { dirname } from "@/lib/utils/path";
import { formatBytes } from "@/lib/utils/filesize";
import FileIcon from "@/components/file-browser/FileIcon";
import ProviderIcon from "@/components/providers/ProviderIcon";
import type { RcloneFile } from "@/lib/rclone/types";

interface Hit {
  provider: string;
  file: RcloneFile;
}

/**
 * FEATURE 2: global unified search. Opens with Ctrl/Cmd+K, runs a debounced
 * recursive search across every connected cloud in parallel, and navigates to
 * the containing folder of a chosen result.
 */
export default function SearchPalette() {
  const open = useUIStore((s) => s.commandOpen);
  const setOpen = useUIStore((s) => s.setCommandOpen);
  const providers = useProviderStore((s) => s.providers);
  const navigate = useNavigate();

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Hit[]>([]);
  const [loading, setLoading] = useState(false);
  const reqId = useRef(0);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setResults([]);
      setLoading(false);
    }
  }, [open]);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const id = ++reqId.current;
    const timer = setTimeout(async () => {
      const settled = await Promise.allSettled(
        providers.map(async (p) => {
          const files = await searchFiles(p.id, q);
          return files
            .slice(0, 20)
            .map<Hit>((file) => ({ provider: p.id, file }));
        }),
      );
      if (id !== reqId.current) return; // a newer query superseded this one
      const hits = settled.flatMap((r) =>
        r.status === "fulfilled" ? r.value : [],
      );
      setResults(hits.slice(0, 100));
      setLoading(false);
    }, 400);
    return () => clearTimeout(timer);
  }, [query, providers]);

  const grouped = useMemo(() => {
    const map = new Map<string, Hit[]>();
    for (const h of results) {
      const arr = map.get(h.provider) ?? [];
      arr.push(h);
      map.set(h.provider, arr);
    }
    return Array.from(map.entries());
  }, [results]);

  if (!open) return null;

  const goto = (hit: Hit) => {
    navigate(`/files/${hit.provider}/${dirname(hit.file.Path)}`);
    setOpen(false);
  };

  return (
    <div className="fixed inset-0 z-[80]">
      <div
        className="absolute inset-0 bg-black/40 animate-fade-in"
        onClick={() => setOpen(false)}
      />
      <Command
        label="Search all clouds"
        shouldFilter={false}
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpen(false);
        }}
        className="absolute left-1/2 top-[14%] w-[560px] max-w-[92vw] -translate-x-1/2 overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-2xl animate-slide-up"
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
            const meta = providers.find((p) => p.id === providerId);
            return (
              <Command.Group
                key={providerId}
                heading={
                  <span className="flex items-center gap-1.5 px-2 py-1 text-xs text-muted-foreground">
                    {meta && (
                      <ProviderIcon icon={meta.icon} color={meta.color} size={14} />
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
    </div>
  );
}
