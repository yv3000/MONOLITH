import { useProviderStore } from "@/stores/providerStore";
import { Skeleton } from "@/components/ui/skeleton";
import ProviderCard from "./ProviderCard";

export default function ProviderGrid() {
  const providers = useProviderStore((s) => s.providers);
  const loading = useProviderStore((s) => s.loading);

  if (loading && providers.length === 0) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-24" />
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
      {providers.map((p) => (
        <ProviderCard key={p.id} provider={p} variant="full" />
      ))}
    </div>
  );
}
