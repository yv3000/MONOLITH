import { useEffect, useRef } from "react";
import { useParams } from "react-router-dom";
import { useFileStore } from "@/stores/fileStore";
import { useProviderStore } from "@/stores/providerStore";
import { useJobStore } from "@/stores/jobStore";
import FileToolbar from "@/components/file-browser/FileToolbar";
import FileBreadcrumb from "@/components/file-browser/FileBreadcrumb";
import FileList from "@/components/file-browser/FileList";
import FileGrid from "@/components/file-browser/FileGrid";
import EmptyState from "@/components/file-browser/EmptyState";
import DropZone from "@/components/file-browser/DropZone";
import { Skeleton } from "@/components/ui/skeleton";

export default function FileBrowser() {
  const params = useParams();
  const provider = params.provider ?? "";
  // splat path: react-router gives `*` param for trailing wildcard
  const path = (params["*"] as string | undefined) ?? "";

  const files = useFileStore((s) => s.files);
  const loading = useFileStore((s) => s.loading);
  const error = useFileStore((s) => s.error);
  const navigate = useFileStore((s) => s.navigate);
  const refresh = useFileStore((s) => s.refresh);
  const viewMode = useFileStore((s) => s.viewMode);
  const searchQuery = useFileStore((s) => s.searchQuery);
  const providers = useProviderStore((s) => s.providers);
  const jobs = useJobStore((s) => s.jobs);

  useEffect(() => {
    if (provider) void navigate(provider, path);
  }, [provider, path, navigate]);

  // FEATURE 5: refresh the current listing when a transfer finishes, so newly
  // uploaded/moved/copied files appear without a manual refresh. Track which
  // jobs we've already reacted to so each completion triggers at most one fetch.
  const refreshedRef = useRef<Set<number>>(new Set());
  useEffect(() => {
    const newlyDone = jobs.filter(
      (j) =>
        (j.status === "success" || j.status === "stopped") &&
        j.completedAt != null &&
        !refreshedRef.current.has(j.id),
    );
    if (newlyDone.length > 0) {
      newlyDone.forEach((j) => refreshedRef.current.add(j.id));
      if (provider) void refresh();
    }
  }, [jobs, provider, refresh]);

  if (!provider && providers.length === 0) {
    return <EmptyState type="no-clouds" />;
  }
  if (!provider) {
    return <EmptyState type="select-cloud" />;
  }

  return (
    <DropZone provider={provider} path={path}>
      <div className="flex flex-col h-full gap-3">
        <FileBreadcrumb provider={provider} path={path} />
        <FileToolbar />

        {loading ? (
          <div className="space-y-2">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : error ? (
          <EmptyState type="error" message={error} />
        ) : files.length === 0 ? (
          <EmptyState type="empty-folder" />
        ) : viewMode === "list" ? (
          <FileList files={files} provider={provider} currentPath={path} />
        ) : searchQuery && files.length === 0 ? (
          <EmptyState type="no-results" />
        ) : (
          <FileGrid files={files} provider={provider} currentPath={path} />
        )}
      </div>
    </DropZone>
  );
}
