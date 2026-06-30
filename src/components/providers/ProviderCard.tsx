import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { MoreVertical, Trash2, RefreshCw } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { useProviderStore } from "@/stores/providerStore";
import { useUIStore } from "@/stores/uiStore";
import { useDragDrop } from "@/hooks/useDragDrop";
import { useDragStore } from "@/stores/dragStore";
import { cn } from "@/lib/utils";
import type { CloudProvider } from "@/types/provider";
import ProviderIcon from "./ProviderIcon";
import StorageBar from "./StorageBar";

interface ProviderCardProps {
  provider: CloudProvider;
  /** Compact = sidebar variant; Full = dashboard variant */
  variant?: "compact" | "full";
}

export default function ProviderCard({
  provider,
  variant = "compact",
}: ProviderCardProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const refreshAbout = useProviderStore((s) => s.refreshAbout);
  const openModal = useUIStore((s) => s.openModal);
  const { onDrop } = useDragDrop();
  const hover = useDragStore((s) => s.hover);

  useEffect(() => {
    if (!provider.about) {
      void refreshAbout(provider.id);
    }
  }, [provider.id, provider.about, refreshAbout]);

  const isActive = location.pathname.startsWith(`/files/${provider.id}`);

  if (variant === "compact") {
    return (
      <div
        className={cn(
          "group flex items-center gap-2 rounded-md px-2 py-1.5 cursor-pointer transition-colors",
          isActive
            ? "bg-accent"
            : "hover:bg-accent/50",
        )}
        onDragOver={(e) => {
          if (!e.dataTransfer.types.includes("application/x-nimbusher")) return;
          e.preventDefault();
          hover(provider.id, e.altKey, e.clientX, e.clientY);
        }}
        onDrop={(e) => {
          if (!e.dataTransfer.types.includes("application/x-nimbusher")) return;
          void onDrop({ provider: provider.id, path: "" }, e);
        }}
        onClick={() => navigate(`/files/${provider.id}`)}
      >
        <ProviderIcon
          icon={provider.icon}
          color={provider.color}
          size={20}
        />
        <span className="flex-1 text-sm font-medium truncate">
          {provider.displayName}
        </span>
        <DropdownMenu>
          <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6 opacity-0 group-hover:opacity-100"
            >
              <MoreVertical className="h-3 w-3" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              onClick={(e) => {
                e.stopPropagation();
                void refreshAbout(provider.id);
              }}
            >
              <RefreshCw className="h-4 w-4" />
              Refresh
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={(e) => {
                e.stopPropagation();
                openModal("removeProvider", { id: provider.id });
              }}
              className="text-destructive focus:text-destructive"
            >
              <Trash2 className="h-4 w-4" />
              Disconnect
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    );
  }

  // Full variant — dashboard
  return (
    <div
      className="rounded-lg border border-border bg-card p-4 cursor-pointer hover:border-foreground/20 transition-colors"
      onClick={() => navigate(`/files/${provider.id}`)}
    >
      <div className="flex items-center gap-3 mb-3">
        <ProviderIcon
          icon={provider.icon}
          color={provider.color}
          size={36}
        />
        <div className="flex-1 min-w-0">
          <h3 className="font-medium truncate">{provider.displayName}</h3>
          <p className="text-xs text-muted-foreground">{provider.type}</p>
        </div>
      </div>
      <StorageBar about={provider.about} color={provider.color} />
    </div>
  );
}
