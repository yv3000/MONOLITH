import { useState } from "react";
import { ArrowRightLeft, ChevronDown, ChevronUp, X } from "lucide-react";
import { useJobStore } from "@/stores/jobStore";
import { useUIStore } from "@/stores/uiStore";
import { Button } from "@/components/ui/button";
import JobItem from "./JobItem";

export default function JobPanel() {
  const [collapsed, setCollapsed] = useState(false);
  const jobs = useJobStore((s) => s.jobs);
  const jobPanelOpen = useUIStore((s) => s.jobPanelOpen);
  const setJobPanel = useUIStore((s) => s.setJobPanel);
  const activeJobs = jobs.filter((j) => j.status === "running");

  if (activeJobs.length === 0 || !jobPanelOpen) return null;

  return (
    <div className="fixed bottom-8 right-6 w-80 rounded-xl border border-border bg-background shadow-2xl z-50 overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3">
        <button
          className="flex items-center gap-2 flex-1 text-left"
          onClick={() => setCollapsed(!collapsed)}
        >
          <ArrowRightLeft className="h-4 w-4 text-primary animate-pulse" />
          <span className="text-sm font-medium">
            {activeJobs.length} transfer{activeJobs.length !== 1 ? "s" : ""}
          </span>
          {collapsed ? (
            <ChevronUp className="h-4 w-4 ml-auto" />
          ) : (
            <ChevronDown className="h-4 w-4 ml-auto" />
          )}
        </button>
        <Button
          variant="ghost"
          size="icon"
          className="h-6 w-6"
          onClick={() => setJobPanel(false)}
          title="Hide panel"
        >
          <X className="h-3 w-3" />
        </Button>
      </div>

      {!collapsed && (
        <div className="border-t border-border max-h-72 overflow-y-auto">
          {activeJobs.map((job) => (
            <JobItem key={job.id} job={job} variant="compact" />
          ))}
        </div>
      )}
    </div>
  );
}
