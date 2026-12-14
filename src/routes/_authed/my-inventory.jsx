import { useMemo } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Boxes, ArrowLeftRight, ReceiptText, BookOpen } from "lucide-react";
import { useActor } from "@/lib/useActor";
import { useT } from "@/lib/i18n";
import { useList } from "@/lib/useList";
import { num, dateOnly } from "@/lib/format";
import PageHeader from "@/components/coop/PageHeader";
import StatCard from "@/components/coop/StatCard";
import EmptyState from "@/components/coop/EmptyState";
import { Button } from "@/components/ui/button";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";

export const Route = createFileRoute("/_authed/my-inventory")({
  component: MyInventoryPage,
});

function MyInventoryPage() {
  const { t } = useT();
  const { member } = useActor();
  const mid = member?.member_id;
  const email = member?.user_email ?? "";

  const { rows: stock } = useList("MemberInventory", { member_id: mid }, { limit: 100 });
  const { rows: distributions } = useList("RiceDistribution", { member_id: mid }, { limit: 200 });
  const { rows: sales } = useList("RiceSale", { member_id: mid }, { limit: 200 });
  const { rows: incoming } = useList("RiceTransfer", { to_member_email: email }, { limit: 100 });
  const { rows: outgoing } = useList("RiceTransfer", { from_member_email: email }, { limit: 100 });

  const movements = useMemo(() => {
    const list = [
      ...distributions.map((d) => ({
        id: `d-${d.id}`, date: d.distribution_date || d.created_date, ref: d.ref_number,
        desc: "Received from the cooperative", product: d.product_name, added: d.quantity, deducted: 0,
      })),
      ...incoming.filter((tr) => tr.status === "completed").map((tr) => ({
        id: `ti-${tr.id}`, date: tr.completed_date || tr.created_date, ref: tr.ref_number,
        desc: `Received from ${tr.from_member_name}`, product: tr.product_name, added: tr.quantity, deducted: 0,
      })),
      ...outgoing.filter((tr) => tr.status === "completed").map((tr) => ({
        id: `to-${tr.id}`, date: tr.completed_date || tr.created_date, ref: tr.ref_number,
        desc: `Transferred to ${tr.to_member_name}`, product: tr.product_name, added: 0, deducted: tr.quantity,
      })),
      ...sales.map((s) => ({
        id: `s-${s.id}`, date: s.sale_date || s.created_date, ref: s.ref_number,
        desc: "Sold to a customer", product: s.product_name, added: 0, deducted: s.quantity,
      })),
    ];
    return list.sort((a, b) => String(b.date).localeCompare(String(a.date)));
  }, [distributions, incoming, outgoing, sales]);

  if (!member) {
    return (
      <div className="mx-auto max-w-3xl">
        <EmptyState icon={Boxes} title="No member record linked to this account" hint="Ask the secretary to register you as a cooperative member." />
      </div>
    );
  }

  const available = stock.reduce((s, r) => s + (Number(r.qty_available) || 0), 0);
  const reserved = stock.reduce((s, r) => s + (Number(r.qty_reserved) || 0), 0);

  return (
    <div className="mx-auto max-w-[1180px] space-y-5">
      <PageHeader title={t("nav.myInventory")} subtitle="The rice assigned to you by the cooperative." />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Available to sell" value={`${num(available - reserved)} sacks`} hint="Ready for selling or transfer" icon={Boxes} />
        <StatCard label="Reserved" value={`${num(reserved)} sacks`} hint="Held for pending transfers" icon={ArrowLeftRight} tone="amber" />
        <StatCard label="Varieties" value={stock.length} hint="Different rice types on hand" icon={ReceiptText} tone="blue" />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {stock.map((s) => (
          <div key={s.id} className="coop-card p-4">
            <p className="text-sm font-semibold">{s.product_name}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">{s.sack_weight_kg ? `${s.sack_weight_kg} kg per sack` : "Sack size not set"}</p>
            <p className="mt-3 font-display text-2xl font-semibold tabular-nums">
              {num((s.qty_available ?? 0) - (s.qty_reserved ?? 0))}
              <span className="ml-1 text-sm font-normal text-muted-foreground">sacks available</span>
            </p>
            {s.qty_reserved ? <p className="text-xs text-[#8A5B12]">{num(s.qty_reserved)} sacks reserved</p> : null}
          </div>
        ))}
        {!stock.length ? (
          <div className="coop-card sm:col-span-2 lg:col-span-3">
            <EmptyState icon={Boxes} title="No rice yet" hint="An officer will record a distribution to you. It appears here right away." />
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap gap-2">
        <Button asChild><Link to="/sales-entry"><ReceiptText className="mr-2 h-4 w-4" /> {t("nav.recordSale")}</Link></Button>
        <Button asChild variant="outline"><Link to="/transfers"><ArrowLeftRight className="mr-2 h-4 w-4" /> {t("nav.transferRice")}</Link></Button>
        <Button asChild variant="outline"><Link to="/passbook"><BookOpen className="mr-2 h-4 w-4" /> {t("nav.myPassbook")}</Link></Button>
      </div>

      <div className="coop-card overflow-hidden">
        <h2 className="px-5 pt-5 font-display text-lg font-semibold">Rice movements</h2>
        {movements.length ? (
          <div className="mt-3 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Reference</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead className="hidden sm:table-cell">Variety</TableHead>
                  <TableHead className="text-right">Added</TableHead>
                  <TableHead className="text-right">Deducted</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {movements.map((m) => (
                  <TableRow key={m.id}>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{dateOnly(m.date)}</TableCell>
                    <TableCell className="whitespace-nowrap font-mono text-xs">{m.ref}</TableCell>
                    <TableCell className="text-sm">{m.desc}</TableCell>
                    <TableCell className="hidden text-sm sm:table-cell">{m.product}</TableCell>
                    <TableCell className="text-right text-sm font-semibold tabular-nums text-primary">{m.added ? `+${num(m.added)}` : "—"}</TableCell>
                    <TableCell className="text-right text-sm font-semibold tabular-nums text-[#8A3A2B]">{m.deducted ? `−${num(m.deducted)}` : "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          <EmptyState icon={Boxes} title="No rice movements yet" hint="Distributions, transfers and sales appear here." />
        )}
      </div>
    </div>
  );
}