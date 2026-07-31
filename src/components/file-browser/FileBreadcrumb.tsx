import { useNavigate } from "react-router-dom";
import { ChevronRight, HardDrive } from "lucide-react";
import { breadcrumbs, fileRoute } from "@/lib/utils/path";
import { useProviderStore } from "@/stores/providerStore";
import { cn } from "@/lib/utils";

interface FileBreadcrumbProps {
  provider: string;
  path: string;
}

export default function FileBreadcrumb({ provider, path }: FileBreadcrumbProps) {
  const navigate = useNavigate();
  const providers = useProviderStore((state) => state.providers);
  const currentProvider = providers.find((item) => item.id === provider);
  const parts = breadcrumbs(path);

  const goTo = (segments: string[]) => {
    navigate(fileRoute(provider, segments.join("/")));
  };

  return (
    <nav className="flex items-center gap-1 text-sm overflow-x-auto whitespace-nowrap" aria-label="Breadcrumb">
      <button
        onClick={() => goTo([])}
        className={cn(
          "flex items-center gap-1.5 px-2 py-1 rounded hover:bg-accent transition-colors",
          parts.length === 0
            ? "text-foreground font-medium"
            : "text-muted-foreground",
        )}
      >
        <HardDrive className="h-3.5 w-3.5" />
        {currentProvider?.displayName ?? provider}
      </button>
      {parts.map((segment, index) => {
        const last = index === parts.length - 1;
        return (
          <div key={`${segment}:${index}`} className="flex items-center gap-1">
            <ChevronRight className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
            <button
              onClick={() => goTo(parts.slice(0, index + 1))}
              className={cn(
                "px-2 py-1 rounded hover:bg-accent transition-colors",
                last
                  ? "text-foreground font-medium"
                  : "text-muted-foreground",
              )}
            >
              {segment}
            </button>
          </div>
        );
      })}
    </nav>
  );
}
