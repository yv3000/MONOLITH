import { useEffect } from "react";
import { useProviderStore } from "@/stores/providerStore";
import { useJobStore } from "@/stores/jobStore";
import StorageOverview from "@/components/dashboard/StorageOverview";
import ProviderStats from "@/components/dashboard/ProviderStats";
import RecentFiles from "@/components/dashboard/RecentFiles";
import QuickActions from "@/components/dashboard/QuickActions";

export default function Dashboard() {
  const providers = useProviderStore((s) => s.providers);
  const refreshAllAbout = useProviderStore((s) => s.refreshAllAbout);
  const jobs = useJobStore((s) => s.jobs);

  useEffect(() => {
    void refreshAllAbout();
  }, [refreshAllAbout]);

  const completedToday = jobs.filter(
    (j) =>
      j.status === "success" &&
      j.completedAt &&
      j.completedAt > Date.now() - 86_400_000,
  ).length;

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <header>
        <h1 className="text-xl font-semibold tracking-tight">Dashboard</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          {providers.length} cloud{providers.length !== 1 ? "s" : ""} connected
          {completedToday > 0 &&
            ` · ${completedToday} transfer${completedToday !== 1 ? "s" : ""} today`}
        </p>
      </header>

      <QuickActions />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-1">
          <StorageOverview />
        </div>
        <div className="lg:col-span-2">
          <ProviderStats />
        </div>
      </div>

      <RecentFiles />
    </div>
  );
}
