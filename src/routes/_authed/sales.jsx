import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ReceiptText } from "lucide-react";
import { useActor } from "@/lib/useActor";
import { useT } from "@/lib/i18n";
import { useList } from "@/lib/useList";
import { peso, num, dateOnly } from "@/lib/format";
import PageHeader from "@/components/coop/PageHeader";
import StatusBadge from "@/components/coop/StatusBadge";
import EmptyState from "@/components/coop/EmptyState";
import SaleEntryForm from "@/components/coop/SaleEntryForm";
import { Input } from "@/components/ui/input";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";

export const Route = createFileRoute("/_authed/sales")({
  component: SalesPage,
});

function MemberSales() {
  const { t } = useT();
  const { member } = useActor();
  const mid = member?.member_id;
  const { rows: sales, refetch } = useList(
    "RiceSale",
    mid ? { member_id: mid } : {},
    { sort: "-created_date", limit: 200 }
  );

  const totals = useMemo(() => ({
    proceeds: sales.reduce((s, r) => s + (Number(r.total_amount) || 0), 0),
    balance: sales.reduce((s, r) => s + (Number(r.balance) || 0), 0),
    sacks: sales.reduce((s, r) => s + (Number(r.quantity) || 0), 0),
  }), [sales]);

  return (
    <div className="mx-auto max-w-[1180px] space-y-5">
      <PageHeader title={t("nav.recordSale")} subtitle="Record every sale so your passbook and remittance stay accurate." />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,420px)_1fr]">
        <SaleEntryForm member={member} onSaved={refetch} />

        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="coop-card p-4">
              <p className="coop-label">Sacks sold</p>
              <p className="mt-1 font-display text-xl font-semibold tabular-nums">{num(totals.sacks)}</p>
            </div>
            <div className="coop-card p-4">
              <p className="coop-label">Sales proceeds</p>
              <p className="mt-1 font-display text-xl font-semibold tabular-nums">{peso(totals.proceeds)}</p>
            </div>
            <div className="coop-card p-4">
              <p className="coop-label">Still to remit</p>
              <p className="mt-1 font-display text-xl font-semibold tabular-nums">{peso(totals.balance)}</p>
            </div>
          </div>
          <SalesTable rows={sales} showMember={false} />
        </div>
      </div>
    </div>
  );
}

export function SalesTable({ rows, showMember }) {
  const { t } = useT();
  if (!rows.length) {
    return (
      <div className="coop-card">
        <EmptyState icon={ReceiptText} title="No sales recorded yet" hint="Recorded sales appear here with their receipts." />
      </div>
    );
  }
  return (
    <div className="coop-card overflow-hidden">
      <h2 className="px-5 pt-5 font-display text-lg font-semibold">{showMember ? "All member sales" : "My sales"}</h2>
      <div className="mt-3 overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Reference</TableHead>
              {showMember ? <TableHead>Member</TableHead> : null}
              <TableHead className="hidden sm:table-cell">Variety</TableHead>
              <TableHead className="text-right">Sacks</TableHead>
              <TableHead className="text-right">Proceeds</TableHead>
              <TableHead className="text-right">Balance</TableHead>
              <TableHead>Remittance</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((s) => (
              <TableRow key={s.id}>
                <TableCell className="whitespace-nowrap">
                  <span className="block font-mono text-xs">{s.ref_number}</span>
                  <span className="block text-[11px] text-muted-foreground">{dateOnly(s.sale_date)}</span>
                </TableCell>
                {showMember ? <TableCell className="text-sm font-medium">{s.member_name}</TableCell> : null}
                <TableCell className="hidden text-sm sm:table-cell">{s.product_name}</TableCell>
                <TableCell className="text-right text-sm tabular-nums">{num(s.quantity)}</TableCell>
                <TableCell className="text-right text-sm tabular-nums">{peso(s.total_amount)}</TableCell>
                <TableCell className="text-right text-sm tabular-nums">{peso(s.balance)}</TableCell>
                <TableCell><StatusBadge status={s.remittance_status} /></TableCell>
                <TableCell className="text-right">
                  <Link to="/receipts/$type/$id" params={{ type: "sale", id: s.id }} className="text-xs font-semibold text-primary hover:underline">
                    Receipt
                  </Link>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <p className="px-5 py-3 text-[11px] text-muted-foreground">{t("common.total")}: {peso(rows.reduce((s, r) => s + (Number(r.total_amount) || 0), 0))}</p>
    </div>
  );
}

export function OfficerSales() {
  const { t } = useT();
  const { rows: sales } = useList("RiceSale", {}, { sort: "-created_date", limit: 300 });
  const [q, setQ] = useState("");
  const filtered = sales.filter(
    (s) =>
      !q.trim() ||
      (s.member_name ?? "").toLowerCase().includes(q.toLowerCase()) ||
      (s.ref_number ?? "").toLowerCase().includes(q.toLowerCase())
  );

  return (
    <div className="mx-auto max-w-[1180px] space-y-5">
      <PageHeader title={t("nav.sales")} subtitle="Every sale recorded by members, with proceeds and remittance status." />
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="coop-card p-4">
          <p className="coop-label">Total proceeds</p>
          <p className="mt-1 font-display text-xl font-semibold tabular-nums">{peso(sales.reduce((s, r) => s + (Number(r.total_amount) || 0), 0))}</p>
        </div>
        <div className="coop-card p-4">
          <p className="coop-label">Outstanding</p>
          <p className="mt-1 font-display text-xl font-semibold tabular-nums">{peso(sales.reduce((s, r) => s + (Number(r.balance) || 0), 0))}</p>
        </div>
        <div className="coop-card p-4">
          <p className="coop-label">Sacks sold</p>
          <p className="mt-1 font-display text-xl font-semibold tabular-nums">{num(sales.reduce((s, r) => s + (Number(r.quantity) || 0), 0))}</p>
        </div>
      </div>
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by member or reference" className="h-12" />
      <SalesTable rows={filtered} showMember />
    </div>
  );
}

function SalesPage() {
  const { isOfficer } = useActor();
  return isOfficer ? <OfficerSales /> : <MemberSales />;
}