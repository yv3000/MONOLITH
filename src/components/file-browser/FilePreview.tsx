import { useEffect, useState } from "react";
import { format } from "date-fns";
import { Skeleton } from "@/components/ui/skeleton";
import { useRcloneStore } from "@/stores/rcloneStore";
import type { RcloneFile } from "@/lib/rclone/types";
import { fileCategory } from "@/lib/utils/mime";
import { rcloneServeUrl } from "@/lib/utils/path";
import { formatBytes } from "@/lib/utils/filesize";

interface FilePreviewProps {
  file: RcloneFile;
  provider: string;
  fullPath: string;
}

const TEXT_PREVIEW_BYTES = 100_000;

async function readTextPrefix(response: Response): Promise<string> {
  if (!response.body) return (await response.text()).slice(0, TEXT_PREVIEW_BYTES);
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let bytes = 0;
  let text = "";
  try {
    while (bytes < TEXT_PREVIEW_BYTES) {
      const { done, value } = await reader.read();
      if (done) break;
      const remaining = TEXT_PREVIEW_BYTES - bytes;
      const chunk = value.subarray(0, remaining);
      bytes += chunk.byteLength;
      text += decoder.decode(chunk, { stream: bytes < TEXT_PREVIEW_BYTES });
      if (chunk.byteLength < value.byteLength) break;
    }
    text += decoder.decode();
    return text;
  } finally {
    await reader.cancel().catch(() => undefined);
  }
}

export default function FilePreview({ file, provider, fullPath }: FilePreviewProps) {
  const [src, setSrc] = useState<string | null>(null);
  const [textContent, setTextContent] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const category = fileCategory(file.Name, file.IsDir);
  const auth = useRcloneStore((state) => state.auth);

  useEffect(() => {
    const controller = new AbortController();
    let objectUrl: string | null = null;
    setSrc(null);
    setTextContent(null);
    setError(null);

    if (!auth) {
      setLoading(false);
      setError("rclone is not connected.");
      return () => controller.abort();
    }

    setLoading(true);
    const url = rcloneServeUrl(auth.url, provider, fullPath);
    const authorization = `Basic ${btoa(`${auth.user}:${auth.password}`)}`;

    void (async () => {
      try {
        if (category === "image" || category === "pdf") {
          const response = await fetch(url, {
            headers: { Authorization: authorization },
            signal: controller.signal,
          });
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          objectUrl = URL.createObjectURL(await response.blob());
          if (!controller.signal.aborted) setSrc(objectUrl);
        } else if (category === "text" || category === "code") {
          const response = await fetch(url, {
            headers: {
              Authorization: authorization,
              ...(file.Size > 0
                ? { Range: `bytes=0-${TEXT_PREVIEW_BYTES - 1}` }
                : {}),
            },
            signal: controller.signal,
          });
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          const text = await readTextPrefix(response);
          if (!controller.signal.aborted) setTextContent(text);
        }
      } catch (reason) {
        if (!controller.signal.aborted) {
          console.warn("preview fetch failed:", reason);
          setError(`Preview failed: ${String(reason)}`);
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();

    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [auth, category, file.Size, fullPath, provider]);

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
        ) : error ? (
          <p className="text-sm text-destructive p-8">{error}</p>
        ) : category === "image" && src ? (
          <img src={src} alt={file.Name} className="max-h-[60vh] object-contain" />
        ) : category === "pdf" && src ? (
          <embed src={src} type="application/pdf" className="w-full h-[60vh]" />
        ) : (category === "text" || category === "code") &&
          textContent != null ? (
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
