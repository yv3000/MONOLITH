import { useEffect, useRef, useState } from "react";
import { Search, Loader2, Cloud } from "lucide-react";
import { useUIStore } from "@/stores/uiStore";
import { useProviderStore } from "@/stores/providerStore";
import { searchFiles } from "@/lib/rclone/operations";
import { useNavigate } from "react-router-dom";
import type { RcloneFile } from "@/lib/rclone/types";
import { formatBytes } from "@/lib/utils/filesize";
import { cn } from "@/lib/utils";

interface SearchResult {
  file: RcloneFile;
  provider: string;
}

export default function CommandPalette() {
  const commandOpen = useUIStore((s) => s.commandOpen);
  const setCommandOpen = useUIStore((s) => s.setCommandOpen);
  const providers = useProviderStore((s) => s.providers);
  const navigate = useNavigate();

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Focus input when opened
  useEffect(() => {
    if (commandOpen) {
      setQuery("");
      setResults([]);
      setSelected(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [commandOpen]);

  // Debounced search across all providers
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!query.trim() || query.length < 2) {
      setResults([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    debounceRef.current = setTimeout(async () => {
      try {
        const searches = providers.map(async (p) => {
          try {
            const files = await searchFiles(p.id, query);
            return files.map((f) => ({ file: f, provider: p.id }));
          } catch {
            return [];
          }
        });
        const all = (await Promise.allSettled(searches))
          .flatMap((r) => (r.status === "fulfilled" ? r.value : []));
        // Sort: dirs last, then by name
        all.sort((a, b) => {
          if (a.file.IsDir !== b.file.IsDir) return a.file.IsDir ? 1 : -1;
          return a.file.Name.localeCompare(b.file.Name);
        });
        setResults(all.slice(0, 50)); // cap at 50 results
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 350);

    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [query, providers]);

  const handleSelect = (result: SearchResult) => {
    const parentPath = result.file.Path.includes("/")
      ? result.file.Path.substring(0, result.file.Path.lastIndexOf("/"))
      : "";
    navigate(`/files/${result.provider}/${parentPath}`);
    setCommandOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelected((s) => Math.min(s + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelected((s) => Math.max(s - 1, 0));
    } else if (e.key === "Enter" && results[selected]) {
      handleSelect(results[selected]);
    } else if (e.key === "Escape") {
      setCommandOpen(false);
    }
  };

  if (!commandOpen) return null;

  return (
    // Backdrop
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center pt-[15vh]"
      onClick={() => setCommandOpen(false)}
    >
      <div
        className="w-full max-w-xl bg-background rounded-xl border border-border shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        {/* Search input */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-border">
          {loading ? (
            <Loader2 className="h-4 w-4 text-muted-foreground animate-spin shrink-0" />
          ) : (
            <Search className="h-4 w-4 text-muted-foreground shrink-0" />
          )}
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => { setQuery(e.target.value); setSelected(0); }}
            placeholder="Search across all clouds…"
            className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
          <kbd className="text-xs text-muted-foreground border border-border rounded px-1.5 py-0.5">
            Esc
          </kbd>
        </div>

        {/* Results */}
        <div className="max-h-[50vh] overflow-y-auto">
          {!query.trim() ? (
            <div className="px-4 py-6 text-center text-sm text-muted-foreground">
              <Cloud className="h-8 w-8 mx-auto mb-2 opacity-30" />
              Type to search across {providers.length} cloud{providers.length !== 1 ? "s" : ""}
            </div>
          ) : query.length < 2 ? (
            <div className="px-4 py-3 text-xs text-muted-foreground">
              Type at least 2 characters…
            </div>
          ) : loading && results.length === 0 ? (
            <div className="px-4 py-6 text-center text-sm text-muted-foreground">
              Searching…
            </div>
          ) : results.length === 0 ? (
            <div className="px-4 py-6 text-center text-sm text-muted-foreground">
              No results for "{query}"
            </div>
          ) : (
            <div className="py-1">
              {results.map((r, i) => (
                <button
                  key={`${r.provider}:${r.file.Path}`}
                  onClick={() => handleSelect(r)}
                  className={cn(
                    "w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors",
                    i === selected ? "bg-accent" : "hover:bg-accent/50",
                  )}
                >
                  <span className="text-lg shrink-0">
                    {r.file.IsDir ? "📁" : "📄"}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{r.file.Name}</p>
                    <p className="text-xs text-muted-foreground truncate">
                      {r.provider}:/{r.file.Path}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <span className="text-xs text-muted-foreground">
                      {r.file.IsDir ? "Folder" : formatBytes(r.file.Size)}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Footer hint */}
        {results.length > 0 && (
          <div className="px-4 py-2 border-t border-border flex gap-3 text-xs text-muted-foreground">
            <span><kbd className="border border-border rounded px-1">↑↓</kbd> navigate</span>
            <span><kbd className="border border-border rounded px-1">Enter</kbd> open</span>
            <span className="ml-auto">{results.length} result{results.length !== 1 ? "s" : ""}</span>
          </div>
        )}
      </div>
    </div>
  );
}
