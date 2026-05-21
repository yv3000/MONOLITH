import { useJobStore } from "@/stores/jobStore";
import { Button } from "@/components/ui/button";
import { Trash2 } from "lucide-react";
import JobItem from "./JobItem";

export default function JobHistory() {
  const jobs = useJobStore((s) => s.jobs);
  const clearCompleted = useJobStore((s) => s.clearCompleted);

  const completed = jobs.filter((j) => j.status !== "running");
  const active = jobs.filter((j) => j.status === "running");

  return (
    <div className="space-y-6">
      <section className="space-y-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Active ({active.length})
        </h2>
        {active.length === 0 ? (
          <p className="text-sm text-muted-foreground">No active transfers</p>
        ) : (
          <div className="space-y-2">
            {active.map((j) => (
              <JobItem key={j.id} job={j} variant="full" />
            ))}
          </div>
        )}
      </section>

      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            History ({completed.length})
          </h2>
          {completed.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={clearCompleted}
              className="h-7 text-xs"
            >
              <Trash2 className="h-3 w-3" />
              Clear
            </Button>
          )}
        </div>
        {completed.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Completed transfers will appear here
          </p>
        ) : (
          <div className="space-y-2">
            {completed.map((j) => (
              <JobItem key={j.id} job={j} variant="full" />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
