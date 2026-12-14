export default function MiniBars({ data, suffix = "" }) {
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <div className="flex items-end gap-2 sm:gap-3">
      {data.map((d) => (
        <div key={d.label} className="flex flex-1 flex-col items-center gap-2">
          <span className="text-[11px] font-semibold tabular-nums text-muted-foreground">
            {d.value}
            {suffix}
          </span>
          <div className="flex h-32 w-full items-end rounded-lg bg-secondary/60">
            <div
              className="w-full rounded-lg bg-primary/85 transition-all"
              style={{ height: `${Math.max((d.value / max) * 100, 4)}%` }}
            />
          </div>
          <span className="text-[11px] text-muted-foreground">{d.label}</span>
        </div>
      ))}
    </div>
  );
}