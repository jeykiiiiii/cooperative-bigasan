import { cn } from "@/lib/utils";

export default function StatCard({ label, value, hint, icon: Icon, tone = "primary", className }) {
  const tones = {
    primary: "bg-secondary text-primary",
    amber: "bg-[#FBF1DC] text-[#8A5B12]",
    blue: "bg-[#E6EFF4] text-[#1F4E63]",
    rose: "bg-[#F9E9E6] text-[#8A3A2B]",
  };
  return (
    <div className={cn("coop-card p-5", className)}>
      <div className="flex items-start justify-between gap-3">
        <p className="coop-label leading-snug">{label}</p>
        {Icon ? (
          <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-xl", tones[tone])}>
            <Icon className="h-[18px] w-[18px]" strokeWidth={1.8} />
          </span>
        ) : null}
      </div>
      <p className="mt-3 font-display text-[26px] font-semibold leading-tight tabular-nums text-foreground">
        {value}
      </p>
      {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}