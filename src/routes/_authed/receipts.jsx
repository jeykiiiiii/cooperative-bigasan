import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { FileText, Search } from "lucide-react";
import { useActor } from "@/lib/useActor";
import { useT } from "@/lib/i18n";
import { useList } from "@/lib/useList";
import { peso, dateOnly } from "@/lib/format";
import PageHeader from "@/components/coop/PageHeader";
import EmptyState from "@/components/coop/EmptyState";
import StatusBadge from "@/components/coop/StatusBadge";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";

export const Route = createFileRoute("/_authed/receipts")({
  component: ReceiptsPage,
});

const TYPE_LABEL = {
  distribution: "Rice distribution",
  sale: "Rice sale",
  transfer: "Rice transfer",
  remittance: "Collection",
  payout: "Commission payout",
  adjustment: "Stock adjustment",
};

function ReceiptsPage() {
  const { t } = useT();
  const { isOfficer } = useActor();
  const [q, setQ] = useState("");
  const [type, setType] = useState("all");

  const { rows: distributions } = useList("RiceDistribution", {}, { sort: "-created_date", limit: 200 });
  const { rows: sales } = useList("RiceSale", {}, { sort: "-created_date", limit: 200 });
  const { rows: transfers } = useList("RiceTransfer", { status: "completed" }, { sort: "-created_date", limit: 200 });
  const { rows: remittances } = useList("Remittance", {}, { sort: "-created_date", limit: 200 });
  const { rows: payouts } = useList("CommissionPayout", {}, { sort: "-created_date", limit: 200 });
  const { rows: adjustments } = useList("InventoryTransaction", {}, { sort: "-created_date", limit: 100 });

  const rows = useMemo(() => {
    const list = [
      ...distributions.map((d) => ({
        type: "distribution", id: d.id, ref: d.ref_number, date: d.distribution_date || d.created_date,
        member: d.member_name, amount: d.total_amount, status: d.payment_status,
      })),
      ...sales.map((s) => ({
        type: "sale", id: s.id, ref: s.ref_number, date: s.sale_date || s.created_date,
        member: s.member_name, amount: s.total_amount, status: s.remittance_status,
      })),
      ...transfers.map((tr) => ({
        type: "transfer", id: tr.id, ref: tr.ref_number, date: tr.completed_date || tr.created_date,
        member: `${tr.from_member_name} → ${tr.to_member_name}`, amount: null, status: tr.status,
      })),
      ...remittances.map((r) => ({
        type: "remittance", id: r.id, ref: r.ref_number, date: r.collection_date || r.created_date,
        member: r.member_name, amount: r.amount, status: r.status,
      })),
      ...payouts.map((p) => ({
        type: "payout", id: p.id, ref: p.ref_number, date: p.payout_date || p.created_date,
        member: p.member_name, amount: p.amount, status: "paid",
      })),
      ...adjustments.map((a) => ({
        type: "adjustment", id: a.id, ref: a.ref_number, date: a.created_date,
        member: a.product_name, amount: null, status: "completed",
      })),
    ];
    return list.sort((a, b) => String(b.date).localeCompare(String(a.date)));
  }, [distributions, sales, transfers, remittances, payouts, adjustments]);

  const filtered = rows.filter((r) => {
    const term = q.trim().toLowerCase();
    const matchesTerm = !term || (r.ref ?? "").toLowerCase().includes(term) || (r.member ?? "").toLowerCase().includes(term);
    return matchesTerm && (type === "all" || r.type === type);
  });

  return (
    <div className="mx-auto max-w-[1180px] space-y-5">
      <PageHeader
        title={t("nav.receipts")}
        subtitle={isOfficer ? "Every official receipt issued by the cooperative." : "Your receipts. Open any one to print or save it."}
      />

      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by reference or name" className="h-12 pl-10" />
        </div>
        <Select value={type} onValueChange={setType}>
          <SelectTrigger className="h-12 sm:w-56"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All receipt types</SelectItem>
            {Object.entries(TYPE_LABEL).map(([value, label]) => (
              <SelectItem key={value} value={value}>{label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="coop-card overflow-hidden">
        {filtered.length ? (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Reference</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead className="hidden sm:table-cell">Name</TableHead>
                  <TableHead className="hidden md:table-cell">Date</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((r) => (
                  <TableRow key={`${r.type}-${r.id}`}>
                    <TableCell className="whitespace-nowrap font-mono text-xs">{r.ref}</TableCell>
                    <TableCell className="text-sm">{TYPE_LABEL[r.type]}</TableCell>
                    <TableCell className="hidden max-w-[220px] truncate text-sm sm:table-cell">{r.member}</TableCell>
                    <TableCell className="hidden whitespace-nowrap text-xs text-muted-foreground md:table-cell">{dateOnly(r.date)}</TableCell>
                    <TableCell className="text-right text-sm tabular-nums">{r.amount != null ? peso(r.amount) : "—"}</TableCell>
                    <TableCell><StatusBadge status={r.status} /></TableCell>
                    <TableCell className="text-right">
                      <Link
                        to="/receipts/$type/$id"
                        params={{ type: r.type, id: r.id }}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                      >
                        <FileText className="h-3.5 w-3.5" /> Open
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          <EmptyState icon={FileText} title="No receipts found" hint="Receipts are created automatically for every transaction." />
        )}
      </div>
    </div>
  );
}