import { AlertCircle, Cloud, FolderOpen, Search } from "lucide-react";
import AddProviderModal from "@/components/providers/AddProviderModal";
import { Button } from "@/components/ui/button";

interface EmptyStateProps {
  type: "no-clouds" | "select-cloud" | "empty-folder" | "no-results" | "error";
  message?: string;
}

const COPY: Record<EmptyStateProps["type"], { title: string; subtitle: string; icon: React.ComponentType<{ className?: string }> }> = {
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

export default function EmptyState({ type, message }: EmptyStateProps) {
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
      {type === "no-clouds" && (
        <AddProviderModal>
          <Button className="mt-4">Connect a cloud</Button>
        </AddProviderModal>
      )}
    </div>
  );
}
