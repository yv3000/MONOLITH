import { type ReactNode } from "react";
import JobPanel from "@/components/jobs/JobPanel";
import DragBadge from "@/components/file-browser/DragBadge";
import Sidebar from "./Sidebar";
import StatusBar from "./StatusBar";
import TitleBar from "./TitleBar";

interface AppShellProps {
  children: ReactNode;
}

/** Root layout: title bar / (sidebar + main content) / status bar / floating job panel. */
export default function AppShell({ children }: AppShellProps) {
  return (
    <div className="flex h-screen flex-col bg-background overflow-hidden text-foreground">
      <TitleBar />

      <div className="flex flex-1 overflow-hidden">
        <Sidebar />
        <main className="flex-1 overflow-hidden flex flex-col">
          <div className="flex-1 overflow-auto p-6">{children}</div>
        </main>
      </div>

      <StatusBar />
      <JobPanel />
      <DragBadge />
    </div>
  );
}
