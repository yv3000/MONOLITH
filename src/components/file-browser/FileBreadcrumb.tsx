import { useNavigate } from "react-router-dom";
import { ChevronRight, HardDrive } from "lucide-react";
import { breadcrumbs } from "@/lib/utils/path";
import { useProviderStore } from "@/stores/providerStore";
import { cn } from "@/lib/utils";

interface FileBreadcrumbProps {
  provider: string;
  path: string;
}

export default function FileBreadcrumb({ provider, path }: FileBreadcrumbProps) {
  const navigate = useNavigate();
  const providers = useProviderStore((s) => s.providers);
  const p = providers.find((x) => x.id === provider);
  const parts = breadcrumbs(path);

  const goTo = (segments: string[]) => {
    const newPath = segments.join("/");
    navigate(`/files/${provider}${newPath ? `/${newPath}` : ""}`);
  };

  return (
    <nav className="flex items-center gap-1 text-sm overflow-x-auto whitespace-nowrap">
      <button
        onClick={() => goTo([])}
        className={cn(
          "flex items-center gap-1.5 px-2 py-1 rounded hover:bg-accent transition-colors",
          parts.length === 0 && "text-foreground font-medium",
          parts.length > 0 && "text-muted-foreground",
        )}
      >
        <HardDrive className="h-3.5 w-3.5" />
        {p?.displayName ?? provider}
      </button>
      {parts.map((seg, i) => {
        const isLast = i === parts.length - 1;
        return (
          <div key={i} className="flex items-center gap-1">
            <ChevronRight className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
            <button
              onClick={() => goTo(parts.slice(0, i + 1))}
              className={cn(
                "px-2 py-1 rounded hover:bg-accent transition-colors",
                isLast
                  ? "text-foreground font-medium"
                  : "text-muted-foreground",
              )}
            >
              {seg}
            </button>
          </div>
        );
      })}
    </nav>
  );
}
