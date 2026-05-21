import { useEffect, useState } from "react";
import { fileCategory } from "@/lib/utils/mime";
import rcloneClient from "@/lib/rclone/client";
import type { RcloneFile } from "@/lib/rclone/types";
import { Skeleton } from "@/components/ui/skeleton";
import { formatBytes } from "@/lib/utils/filesize";
import { format } from "date-fns";

interface FilePreviewProps {
  file: RcloneFile;
  provider: string;
  fullPath: string;
}

/**
 * Inline preview using rclone's `[remote]/[path]` HTTP serve. We construct
 * a URL with basic-auth credentials so the browser can load images directly.
 */
export default function FilePreview({ file, provider, fullPath }: FilePreviewProps) {
  const [src, setSrc] = useState<string | null>(null);
  const [textContent, setTextContent] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const cat = fileCategory(file.Name, file.IsDir);
  const auth = rcloneClient.getAuth();

  useEffect(() => {
    if (!auth) return;
    setLoading(true);
    setSrc(null);
    setTextContent(null);

    // rclone serves files at /[remote:]/[path]
    const url = new URL(`/[${provider}:]/${fullPath}`, auth.url);
    const fullUrl = url.toString();

    if (cat === "image" || cat === "pdf") {
      // Fetch as blob with auth header, then create object URL so <img>/<embed>
      // doesn't hit CORS without auth headers.
      void (async () => {
        try {
          const res = await fetch(fullUrl, {
            headers: {
              Authorization: `Basic ${btoa(`${auth.user}:${auth.password}`)}`,
            },
          });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const blob = await res.blob();
          setSrc(URL.createObjectURL(blob));
        } catch (e) {
          console.warn("preview fetch failed:", e);
        } finally {
          setLoading(false);
        }
      })();
    } else if (cat === "text" || cat === "code") {
      void (async () => {
        try {
          const res = await fetch(fullUrl, {
            headers: {
              Authorization: `Basic ${btoa(`${auth.user}:${auth.password}`)}`,
            },
          });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const text = await res.text();
          setTextContent(text.slice(0, 100_000)); // cap at 100KB
        } catch (e) {
          console.warn("preview fetch failed:", e);
        } finally {
          setLoading(false);
        }
      })();
    } else {
      setLoading(false);
    }

    return () => {
      if (src && src.startsWith("blob:")) URL.revokeObjectURL(src);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provider, fullPath, file.Name]);

  return (
    <div className="space-y-3">
      <header>
        <h3 className="font-semibold truncate">{file.Name}</h3>
        <p className="text-xs text-muted-foreground">
          {formatBytes(file.Size)}
          {file.ModTime && ` · ${format(new Date(file.ModTime), "PPp")}`}
        </p>
      </header>

      <div className="rounded-lg border border-border bg-muted/40 min-h-[200px] flex items-center justify-center overflow-hidden">
        {loading ? (
          <Skeleton className="h-64 w-full" />
        ) : cat === "image" && src ? (
          <img src={src} alt={file.Name} className="max-h-[60vh] object-contain" />
        ) : cat === "pdf" && src ? (
          <embed src={src} type="application/pdf" className="w-full h-[60vh]" />
        ) : (cat === "text" || cat === "code") && textContent != null ? (
          <pre className="w-full max-h-[60vh] overflow-auto p-4 text-xs font-mono whitespace-pre-wrap">
            {textContent}
          </pre>
        ) : (
          <p className="text-sm text-muted-foreground p-8">
            Preview not supported for this file type.
          </p>
        )}
      </div>
    </div>
  );
}
