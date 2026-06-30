import { AlertCircle, Cloud, FolderOpen, Search } from "lucide-react";
import AddProviderModal from "@/components/providers/AddProviderModal";
import { Button } from "@/components/ui/button";

interface EmptyStateProps {
  type: "no-clouds" | "select-cloud" | "empty-folder" | "no-results" | "error";
  message?: string;
}

const COPY: Record<
  EmptyStateProps["type"],
  { title: string; subtitle: string; icon: React.ComponentType<{ className?: string }> }
> = {
  "no-clouds": {
    title: "No clouds connected",
    subtitle: "Connect your first cloud storage to get started.",
    icon: Cloud,
  },
  "select-cloud": {
    title: "Select a cloud",
    subtitle: "Pick a cloud from the sidebar to browse its files.",
    icon: FolderOpen,
  },
  "empty-folder": {
    title: "This folder is empty",
    subtitle: "Drop files here or use the upload button.",
    icon: FolderOpen,
  },
  "no-results": {
    title: "No matches",
    subtitle: "Try a different search term.",
    icon: Search,
  },
  error: {
    title: "Something went wrong",
    subtitle: "We could not load this folder.",
    icon: AlertCircle,
  },
};

const POPULAR_CLOUDS = [
  "Google Drive",
  "Dropbox",
  "OneDrive",
  "Amazon S3",
  "Backblaze B2",
  "Cloudflare R2",
];

/** FEATURE 6: first-run onboarding when no remotes are configured. */
function Onboarding() {
  return (
    <div className="flex-1 flex flex-col items-center justify-center text-center p-12">
      <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-primary/15 to-primary/5 flex items-center justify-center mb-5 border border-border">
        <Cloud className="h-10 w-10 text-primary" />
      </div>
      <h2 className="text-2xl font-semibold tracking-tight">
        Welcome to NimbusHer
      </h2>
      <p className="text-sm text-muted-foreground mt-2 max-w-sm">
        One window for every cloud. Connect your first cloud to browse, upload,
        download, and move files across providers.
      </p>

      <AddProviderModal>
        <Button size="lg" className="mt-6">
          <Cloud className="h-4 w-4" />
          Connect a cloud
        </Button>
      </AddProviderModal>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-2 max-w-md">
        {POPULAR_CLOUDS.map((name) => (
          <span
            key={name}
            className="text-xs px-2.5 py-1 rounded-full border border-border bg-muted/40 text-muted-foreground"
          >
            {name}
          </span>
        ))}
        <span className="text-xs px-2.5 py-1 text-muted-foreground">
          and 65+ more
        </span>
      </div>
    </div>
  );
}

export default function EmptyState({ type, message }: EmptyStateProps) {
  if (type === "no-clouds") return <Onboarding />;

  const { title, subtitle, icon: Icon } = COPY[type];
  return (
    <div className="flex-1 flex flex-col items-center justify-center text-center p-12">
      <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
        <Icon className="h-8 w-8 text-muted-foreground" />
      </div>
      <h3 className="text-base font-semibold mb-1">{title}</h3>
      <p className="text-sm text-muted-foreground max-w-xs">
        {message ?? subtitle}
      </p>
    </div>
  );
}
