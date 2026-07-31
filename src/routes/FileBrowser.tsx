import { useEffect, useMemo, useRef } from "react";
import { useParams } from "react-router-dom";
import { useFileStore } from "@/stores/fileStore";
import { useProviderStore } from "@/stores/providerStore";
import { useJobStore } from "@/stores/jobStore";
import { useSettingsStore } from "@/stores/settingsStore";
import FileToolbar from "@/components/file-browser/FileToolbar";
import FileBreadcrumb from "@/components/file-browser/FileBreadcrumb";
import FileList from "@/components/file-browser/FileList";
import FileGrid from "@/components/file-browser/FileGrid";
import EmptyState from "@/components/file-browser/EmptyState";
import DropZone from "@/components/file-browser/DropZone";
import { Skeleton } from "@/components/ui/skeleton";
import { decodeRouteParam } from "@/lib/utils/path";


export default function FileBrowser() {
  const params = useParams();
  const provider = decodeRouteParam(params.provider ?? "");
  const path = decodeRouteParam((params["*"] as string | undefined) ?? "");
  const files = useFileStore((state) => state.files);
  const loading = useFileStore((state) => state.loading);
  const error = useFileStore((state) => state.error);
  const navigate = useFileStore((state) => state.navigate);
  const refresh = useFileStore((state) => state.refresh);
  const viewMode = useFileStore((state) => state.viewMode);
  const searchQuery = useFileStore((state) => state.searchQuery);
  const showHidden = useSettingsStore((state) => state.showHidden);
  const providers = useProviderStore((state) => state.providers);
  const jobs = useJobStore((state) => state.jobs);

  useEffect(() => {
    if (provider) void navigate(provider, path);
  }, [navigate, path, provider]);

  const refreshed = useRef<Set<number>>(new Set());
  useEffect(() => {
    const completed = jobs.filter(
      (job) =>
        (job.status === "success" || job.status === "stopped") &&
        job.completedAt != null &&
        !refreshed.current.has(job.id),
    );
    if (completed.length > 0) {
      completed.forEach((job) => refreshed.current.add(job.id));
      if (provider) void refresh();
    }
  }, [jobs, provider, refresh]);

  const visibleFiles = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return files.filter(
      (file) =>
        (showHidden || !file.Name.startsWith(".")) &&
        (!query || file.Name.toLowerCase().includes(query)),
    );
  }, [files, searchQuery, showHidden]);

  if (!provider && providers.length === 0) return <EmptyState type="no-clouds" />;
  if (!provider) return <EmptyState type="select-cloud" />;

  return (
    <DropZone provider={provider} path={path}>
      <div className="flex flex-col h-full gap-3">
        <FileBreadcrumb provider={provider} path={path} />
        <FileToolbar />

        {loading ? (
          <div className="space-y-2">
            {Array.from({ length: 8 }).map((_, index) => (
              <Skeleton key={index} className="h-10 w-full" />
            ))}
          </div>
        ) : error ? (
          <EmptyState type="error" message={error} />
        ) : files.length === 0 || (visibleFiles.length === 0 && !searchQuery) ? (
          <EmptyState type="empty-folder" />
        ) : visibleFiles.length === 0 ? (
          <EmptyState type="no-results" />
        ) : viewMode === "list" ? (
          <FileList files={visibleFiles} provider={provider} currentPath={path} />
        ) : (
          <FileGrid files={visibleFiles} provider={provider} currentPath={path} />
        )}
      </div>
    </DropZone>
  );
}
