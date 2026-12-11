import { useMemo } from "react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import { useProviderStore } from "@/stores/providerStore";
import { effectiveUsed, formatBytes } from "@/lib/utils/filesize";

export default function StorageOverview() {
  const providers = useProviderStore((s) => s.providers);

  const data = useMemo(() => {
    return providers
      // Combined clouds re-report their accounts' space; skip them to avoid double counting.
      .filter((p) => !p.upstreams && (p.about?.total ?? 0) > 0)
      .map((p) => ({
        name: p.displayName,
        value: effectiveUsed(p.about),
        color: p.color,
      }))
      .filter((d) => d.value > 0);
  }, [providers]);

  const totalUsed = data.reduce((s, d) => s + d.value, 0);
  const totalCapacity = providers.reduce(
    (s, p) => s + (p.upstreams ? 0 : (p.about?.total ?? 0)),
    0,
  );

  return (
    <div className="rounded-lg border border-border bg-card p-4 h-full">
      <h3 className="text-sm font-semibold mb-1">Storage</h3>
      <p className="text-xs text-muted-foreground mb-3">
        Across all clouds
      </p>
      {data.length === 0 ? (
        <div className="flex items-center justify-center h-40 text-sm text-muted-foreground">
          No data yet
        </div>
      ) : (
        <>
          <div className="h-40">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data}
                  cx="50%"
                  cy="50%"
                  innerRadius={45}
                  outerRadius={70}
                  paddingAngle={2}
                  dataKey="value"
                >
                  {data.map((d) => (
                    <Cell key={d.name} fill={d.color} stroke="transparent" />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(v: number) => formatBytes(v)}
                  contentStyle={{
                    backgroundColor: "hsl(var(--popover))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "6px",
                    fontSize: "12px",
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="text-center -mt-32 pointer-events-none">
            <p className="text-xl font-bold">{formatBytes(totalUsed)}</p>
            <p className="text-xs text-muted-foreground">
              of {formatBytes(totalCapacity)}
            </p>
          </div>
          <div className="mt-32" />
        </>
      )}
    </div>
  );
}
