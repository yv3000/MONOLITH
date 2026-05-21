import JobHistory from "@/components/jobs/JobHistory";

export default function Jobs() {
  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <header>
        <h1 className="text-xl font-semibold tracking-tight">Transfers</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Active and completed file operations
        </p>
      </header>
      <JobHistory />
    </div>
  );
}
