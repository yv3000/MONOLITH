import { useNavigate, useLocation } from "react-router-dom";
import {
  Clock,
  FolderOpen,
  HardDrive,
  LayoutDashboard,
  Plus,
  Settings as SettingsIcon,
} from "lucide-react";
import AddProviderModal from "@/components/providers/AddProviderModal";
import ProviderCard from "@/components/providers/ProviderCard";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { useProviders } from "@/hooks/useProviders";
import { useUIStore } from "@/stores/uiStore";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { icon: LayoutDashboard, label: "Dashboard", path: "/dashboard" },
  { icon: FolderOpen, label: "All Files", path: "/files" },
  { icon: Clock, label: "Jobs", path: "/jobs" },
  { icon: SettingsIcon, label: "Settings", path: "/settings" },
];

export default function Sidebar() {
  const navigate = useNavigate();
  const location = useLocation();
  const { providers } = useProviders();
  const sidebarCollapsed = useUIStore((s) => s.sidebarCollapsed);

  if (sidebarCollapsed) {
    return (
      <aside className="w-14 border-r border-border flex flex-col bg-sidebar shrink-0">
        <div className="p-3 flex items-center justify-center">
          <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
            <HardDrive className="w-4 h-4 text-primary-foreground" />
          </div>
        </div>
        <Separator />
        <nav className="p-2 space-y-1">
          {NAV_ITEMS.map(({ icon: Icon, label, path }) => {
            const active =
              path === "/files"
                ? location.pathname.startsWith("/files")
                : location.pathname.startsWith(path);
            return (
              <Button
                key={path}
                variant={active ? "secondary" : "ghost"}
                size="icon"
                onClick={() => navigate(path)}
                title={label}
              >
                <Icon className="h-4 w-4" />
              </Button>
            );
          })}
        </nav>
      </aside>
    );
  }

  return (
    <aside className="w-56 border-r border-border flex flex-col bg-sidebar shrink-0">
      <div className="p-4 flex items-center gap-2">
        <div className="w-7 h-7 rounded-lg bg-primary flex items-center justify-center">
          <HardDrive className="w-4 h-4 text-primary-foreground" />
        </div>
        <span className="font-semibold text-sm tracking-tight">NimbusHer</span>
      </div>

      <Separator />

      <nav className="p-2 space-y-0.5">
        {NAV_ITEMS.map(({ icon: Icon, label, path }) => {
          const active =
            path === "/files"
              ? location.pathname.startsWith("/files")
              : location.pathname.startsWith(path);
          return (
            <button
              key={path}
              onClick={() => navigate(path)}
              className={cn(
                "w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition-colors",
                active
                  ? "bg-accent text-accent-foreground font-medium"
                  : "text-muted-foreground hover:text-foreground hover:bg-accent/50",
              )}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {label}
            </button>
          );
        })}
      </nav>

      <Separator className="my-2" />

      <div className="flex-1 overflow-hidden flex flex-col">
        <div className="px-3 py-1 flex items-center justify-between">
          <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
            My Clouds
          </span>
          <AddProviderModal>
            <Button variant="ghost" size="icon" className="h-6 w-6" title="Add cloud">
              <Plus className="w-3.5 h-3.5" />
            </Button>
          </AddProviderModal>
        </div>

        <ScrollArea className="flex-1 px-2">
          <div className="space-y-0.5 pb-4">
            {providers.length === 0 ? (
              <div className="px-2 py-4 text-center">
                <p className="text-xs text-muted-foreground mb-1">
                  No clouds connected
                </p>
                <AddProviderModal>
                  <Button
                    variant="link"
                    size="sm"
                    className="text-xs h-auto p-0"
                  >
                    + Add your first cloud
                  </Button>
                </AddProviderModal>
              </div>
            ) : (
              providers.map((p) => <ProviderCard key={p.id} provider={p} />)
            )}
          </div>
        </ScrollArea>
      </div>
    </aside>
  );
}
