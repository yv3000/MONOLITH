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
import SearchPalette from "@/components/search/SearchPalette";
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
  const theme = useSettingsStore((s) => s.theme);
  const toggleSidebar = useUIStore((s) => s.toggleSidebar);
  const toggleCommand = useUIStore((s) => s.toggleCommand);
  const closeModal = useUIStore((s) => s.closeModal);

  useEffect(() => {
    void initialize();
    void loadSettings();
  }, [initialize, loadSettings]);

  // BUG 15: apply + persist the theme. Always set an explicit `.dark`/`.light`
  // class so both CSS variables and Tailwind `dark:` utilities stay in sync;
  // "system" tracks the OS preference live.
  useEffect(() => {
    const root = document.documentElement;
    const mql = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const dark = theme === "dark" || (theme === "system" && mql.matches);
      root.classList.toggle("dark", dark);
      root.classList.toggle("light", !dark);
      root.style.colorScheme = dark ? "dark" : "light";
    };
    apply();
    if (theme === "system") {
      mql.addEventListener("change", apply);
      return () => mql.removeEventListener("change", apply);
    }
  }, [theme]);

  useRcloneHealth();
  useJobPoller();
  useKeyboard({
    "Mod+b": (e) => {
      e.preventDefault();
      toggleSidebar();
    },
    "Mod+k": (e) => {
      e.preventDefault();
      toggleCommand();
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
          <SearchPalette />
          <Toaster />
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
}
