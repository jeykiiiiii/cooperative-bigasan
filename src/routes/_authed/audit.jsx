import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ShieldCheck, Search } from "lucide-react";
import { useActor } from "@/lib/useActor";
import { useT } from "@/lib/i18n";
import { useList } from "@/lib/useList";
import { dateTime, peso } from "@/lib/format";
import PageHeader from "@/components/coop/PageHeader";
import EmptyState from "@/components/coop/EmptyState";
import { Input } from "@/components/ui/input";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";

export const Route = createFileRoute("/_authed/audit")({
  component: AuditPage,
});

function AuditPage() {
  const { t } = useT();
  const { isOfficer } = useActor();
  const [q, setQ] = useState("");
  const { rows: logs } = useList("AuditLog", {}, { sort: "-created_date", limit: 300 });

  if (!isOfficer) {
    return (
      <div className="mx-auto max-w-3xl">
        <EmptyState icon={ShieldCheck} title="Audit logs are for officers" hint="Only authorised officers can review the audit trail." />
      </div>
    );
  }

  const filtered = logs.filter((l) => {
    const term = q.trim().toLowerCase();
    return (
      !term ||
      (l.actor_name ?? "").toLowerCase().includes(term) ||
      (l.action ?? "").toLowerCase().includes(term) ||
      (l.ref_number ?? "").toLowerCase().includes(term) ||
      (l.details ?? "").toLowerCase().includes(term)
    );
  });

  return (
    <div className="mx-auto max-w-[1180px] space-y-5">
      <PageHeader title={t("nav.audit")} subtitle="Every important action is recorded and cannot be silently deleted." />

      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by officer, action or reference" className="h-12 pl-10" />
      </div>

      <div className="coop-card overflow-hidden">
        {filtered.length ? (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date &amp; time</TableHead>
                  <TableHead>Officer</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead className="hidden sm:table-cell">Reference</TableHead>
                  <TableHead className="hidden lg:table-cell">Details</TableHead>
                  <TableHead className="hidden md:table-cell">Before → After</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((l) => (
                  <TableRow key={l.id}>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{dateTime(l.created_date)}</TableCell>
                    <TableCell>
                      <span className="block text-sm font-medium">{l.actor_name || "—"}</span>
                      <span className="block text-[11px] capitalize text-muted-foreground">{String(l.actor_position || "").replace("_", " ")}</span>
                    </TableCell>
                    <TableCell className="text-sm capitalize">{String(l.action || "").replace(/_/g, " ")}</TableCell>
                    <TableCell className="hidden font-mono text-xs sm:table-cell">{l.ref_number || "—"}</TableCell>
                    <TableCell className="hidden max-w-[280px] truncate text-sm lg:table-cell">{l.details || "—"}</TableCell>
                    <TableCell className="hidden text-xs text-muted-foreground md:table-cell">
                      {l.before_value || l.after_value ? `${l.before_value || "—"} → ${l.after_value || "—"}` : "—"}
                    </TableCell>
                    <TableCell className="text-right text-sm tabular-nums">{l.amount ? peso(l.amount) : "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          <EmptyState icon={ShieldCheck} title="No audit entries yet" hint="Actions taken in the app will be listed here." />
        )}
      </div>
    </div>
  );
}