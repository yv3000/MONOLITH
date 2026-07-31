import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { MoreVertical, RefreshCw, Trash2 } from "lucide-react";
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
import { fileRoute } from "@/lib/utils/path";
import { cn } from "@/lib/utils";
import type { CloudProvider } from "@/types/provider";
import ProviderIcon from "./ProviderIcon";
import StorageBar from "./StorageBar";

interface ProviderCardProps {
  provider: CloudProvider;
  variant?: "compact" | "full";
}

export default function ProviderCard({
  provider,
  variant = "compact",
}: ProviderCardProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const refreshAbout = useProviderStore((state) => state.refreshAbout);
  const openModal = useUIStore((state) => state.openModal);
  const { onDrop } = useDragDrop();
  const hover = useDragStore((state) => state.hover);
  const route = fileRoute(provider.id);
  const active =
    location.pathname === route || location.pathname.startsWith(`${route}/`);

  useEffect(() => {
    if (!provider.about) void refreshAbout(provider.id);
  }, [provider.about, provider.id, refreshAbout]);

  if (variant === "compact") {
    return (
      <div
        role="button"
        tabIndex={0}
        className={cn(
          "group flex items-center gap-2 rounded-md px-2 py-1.5 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          active ? "bg-accent" : "hover:bg-accent/50",
        )}
        onDragOver={(event) => {
          if (!event.dataTransfer.types.includes("application/x-monolith")) return;
          event.preventDefault();
          hover(provider.id, event.altKey, event.clientX, event.clientY);
        }}
        onDrop={(event) => {
          if (!event.dataTransfer.types.includes("application/x-monolith")) return;
          void onDrop({ provider: provider.id, path: "" }, event);
        }}
        onClick={() => navigate(route)}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            navigate(route);
          }
        }}
      >
        <ProviderIcon icon={provider.icon} color={provider.color} size={20} />
        <span className="flex-1 text-sm font-medium truncate">
          {provider.displayName}
        </span>
        <DropdownMenu>
          <DropdownMenuTrigger asChild onClick={(event) => event.stopPropagation()}>
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6 opacity-0 group-hover:opacity-100 focus:opacity-100"
              aria-label={`Actions for ${provider.displayName}`}
            >
              <MoreVertical className="h-3 w-3" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              onClick={(event) => {
                event.stopPropagation();
                void refreshAbout(provider.id);
              }}
            >
              <RefreshCw className="h-4 w-4" />
              Refresh
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={(event) => {
                event.stopPropagation();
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

  return (
    <button
      className="w-full rounded-lg border border-border bg-card p-4 cursor-pointer hover:border-foreground/20 transition-colors text-left"
      onClick={() => navigate(route)}
    >
      <div className="flex items-center gap-3 mb-3">
        <ProviderIcon icon={provider.icon} color={provider.color} size={36} />
        <div className="flex-1 min-w-0">
          <h3 className="font-medium truncate">{provider.displayName}</h3>
          <p className="text-xs text-muted-foreground">{provider.type}</p>
        </div>
      </div>
      <StorageBar about={provider.about} color={provider.color} />
    </button>
  );
}
