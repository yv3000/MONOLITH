import { useEffect } from "react";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
} from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import AppShell from "@/components/layout/AppShell";
import Dashboard from "@/routes/Dashboard";
import FileBrowser from "@/routes/FileBrowser";
import Jobs from "@/routes/Jobs";
import Settings from "@/routes/Settings";
import Setup from "@/routes/Setup";
import ModalsRoot from "@/components/modals/ModalsRoot";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useRcloneStore } from "@/stores/rcloneStore";
import { useSettingsStore } from "@/stores/settingsStore";
import { useRcloneHealth } from "@/hooks/useRcloneHealth";
import { useJobPoller } from "@/hooks/useJobPoller";
import { useKeyboard } from "@/hooks/useKeyboard";
import { useUIStore } from "@/stores/uiStore";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 2,
    },
  },
});

function AppContent() {
  const isRunning = useRcloneStore((s) => s.isRunning);
  const isConnecting = useRcloneStore((s) => s.isConnecting);
  const initialize = useRcloneStore((s) => s.initialize);
  const loadSettings = useSettingsStore((s) => s.load);
  const toggleSidebar = useUIStore((s) => s.toggleSidebar);
  const closeModal = useUIStore((s) => s.closeModal);

  useEffect(() => {
    void initialize();
    void loadSettings();
  }, [initialize, loadSettings]);

  useRcloneHealth();
  useJobPoller();
  useKeyboard({
    "Mod+b": (e) => {
      e.preventDefault();
      toggleSidebar();
    },
    Escape: () => closeModal(),
  });

  if (isConnecting) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          <p className="text-sm text-muted-foreground">
            Starting rclone daemon…
          </p>
        </div>
      </div>
    );
  }

  if (!isRunning) {
    return <Setup />;
  }

  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/files" element={<FileBrowser />} />
        <Route path="/files/:provider" element={<FileBrowser />} />
        <Route path="/files/:provider/*" element={<FileBrowser />} />
        <Route path="/jobs" element={<Jobs />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </AppShell>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider delayDuration={300}>
        <BrowserRouter>
          <AppContent />
          <ModalsRoot />
          <Toaster />
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
}
