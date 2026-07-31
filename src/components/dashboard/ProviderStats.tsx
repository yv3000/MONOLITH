import { useNavigate } from "react-router-dom";
import { Plus } from "lucide-react";
import { useProviderStore } from "@/stores/providerStore";
import { fileRoute } from "@/lib/utils/path";
import ProviderIcon from "@/components/providers/ProviderIcon";
import StorageBar from "@/components/providers/StorageBar";
import { Button } from "@/components/ui/button";
import AddProviderModal from "@/components/providers/AddProviderModal";

export default function ProviderStats() {
  const navigate = useNavigate();
  const providers = useProviderStore((state) => state.providers);

  if (providers.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border p-6 text-center h-full flex flex-col items-center justify-center">
        <p className="text-sm text-muted-foreground mb-3">
          No clouds connected yet
        </p>
        <AddProviderModal>
          <Button>
            <Plus className="h-4 w-4" />
            Connect cloud
          </Button>
        </AddProviderModal>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-border bg-card p-4 h-full">
      <h3 className="text-sm font-semibold mb-3">Connected clouds</h3>
      <div className="space-y-3">
        {providers.map((provider) => (
          <button
            key={provider.id}
            onClick={() => navigate(fileRoute(provider.id))}
            className="w-full flex items-center gap-3 p-2 rounded-md hover:bg-accent transition-colors text-left"
          >
            <ProviderIcon icon={provider.icon} color={provider.color} size={32} />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">
                {provider.displayName}
              </p>
              <StorageBar
                about={provider.about}
                color={provider.color}
                showLabels
                className="mt-1"
              />
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
