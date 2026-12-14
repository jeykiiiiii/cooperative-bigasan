import { createFileRoute, Link } from "@tanstack/react-router";
import { Wallet, BadgePercent, Banknote, FileText } from "lucide-react";
import { useActor } from "@/lib/useActor";
import { useT } from "@/lib/i18n";
import { useList } from "@/lib/useList";
import { peso, dateOnly } from "@/lib/format";
import PageHeader from "@/components/coop/PageHeader";
import StatCard from "@/components/coop/StatCard";
import StatusBadge from "@/components/coop/StatusBadge";
import EmptyState from "@/components/coop/EmptyState";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";

export const Route = createFileRoute("/_authed/payments")({
  component: MyPaymentsPage,
});

function MyPaymentsPage() {
  const { t } = useT();
  const { member } = useActor();
  const mid = member?.member_id;

  const { rows: distributions } = useList("RiceDistribution", { member_id: mid }, { limit: 200 });
  const { rows: distPayments } = useList("DistributionPayment", { member_id: mid }, { sort: "-payment_date", limit: 200 });
  const { rows: remittances } = useList("Remittance", { member_id: mid }, { sort: "-collection_date", limit: 200 });
  const { rows: payouts } = useList("CommissionPayout", { member_id: mid }, { sort: "-payout_date", limit: 200 });
  const { rows: earnings } = useList("CommissionEarning", { member_id: mid }, { limit: 300 });

  if (!member) {
    return (
      <div className="mx-auto max-w-3xl">
        <EmptyState icon={Wallet} title="No member record linked to this account" hint="Ask the secretary to register you as a cooperative member." />
      </div>
    );
  }

  const riceBalance = distributions.reduce((s, d) => s + (Number(d.balance) || 0), 0);
  const commissionPaid = payouts.reduce((s, p) => s + (Number(p.amount) || 0), 0);
  const commissionUnpaid = earnings.reduce((s, e) => s + (Number(e.amount) || 0), 0) - commissionPaid;
  const remitted = remittances.reduce((s, r) => s + (Number(r.amount) || 0), 0);

  return (
    <div className="mx-auto max-w-[1180px] space-y-5">
      <PageHeader title={t("nav.myPayments")} subtitle="What you still owe the cooperative, and what the cooperative owes you." />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Rice payment balance" value={peso(riceBalance)} hint="Unpaid rice you received" icon={Wallet} tone="rose" />
        <StatCard label="Total remitted" value={peso(remitted)} hint="Sales proceeds turned over" icon={Banknote} />
        <StatCard label="Commission received" value={peso(commissionPaid)} hint="Paid to you" icon={BadgePercent} tone="blue" />
        <StatCard label="Commission unpaid" value={peso(Math.max(commissionUnpaid, 0))} hint="Still to be paid" icon={BadgePercent} tone="amber" />
      </div>

      <Tabs defaultValue="rice">
        <TabsList className="h-auto w-full flex-wrap justify-start gap-1 bg-transparent p-0">
          {[
            ["rice", "Rice payments"],
            ["remittances", "Remittances"],
            ["commission", "Commission payouts"],
          ].map(([value, label]) => (
            <TabsTrigger key={value} value={value} className="rounded-full border border-border bg-white data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
              {label}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="rice" className="mt-4 space-y-4">
          <div className="coop-card overflow-hidden">
            <h2 className="px-5 pt-5 font-display text-base font-semibold">Rice you received</h2>
            {distributions.length ? (
              <div className="mt-3 overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Reference</TableHead>
                      <TableHead className="hidden sm:table-cell">Variety</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                      <TableHead className="text-right">Paid</TableHead>
                      <TableHead className="text-right">Balance</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {distributions.map((d) => (
                      <TableRow key={d.id}>
                        <TableCell className="whitespace-nowrap">
                          <span className="block font-mono text-xs">{d.ref_number}</span>
                          <span className="block text-[11px] text-muted-foreground">{dateOnly(d.distribution_date)}</span>
                        </TableCell>
                        <TableCell className="hidden text-sm sm:table-cell">{d.product_name}</TableCell>
                        <TableCell className="text-right text-sm tabular-nums">{peso(d.total_amount)}</TableCell>
                        <TableCell className="text-right text-sm tabular-nums">{peso(d.amount_paid)}</TableCell>
                        <TableCell className="text-right text-sm font-semibold tabular-nums">{peso(d.balance)}</TableCell>
                        <TableCell><StatusBadge status={d.payment_status} /></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <EmptyState icon={Wallet} title="No rice received yet" hint="Rice given to you by the cooperative appears here." />
            )}
          </div>

          <div className="coop-card overflow-hidden">
            <h2 className="px-5 pt-5 font-display text-base font-semibold">Rice payments made</h2>
            {distPayments.length ? (
              <div className="mt-3 overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Reference</TableHead>
                      <TableHead className="hidden sm:table-cell">For</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {distPayments.map((p) => (
                      <TableRow key={p.id}>
                        <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{dateOnly(p.payment_date)}</TableCell>
                        <TableCell className="font-mono text-xs">{p.ref_number}</TableCell>
                        <TableCell className="hidden text-sm sm:table-cell">{p.distribution_ref}</TableCell>
                        <TableCell className="text-right text-sm font-semibold tabular-nums">{peso(p.amount)}</TableCell>
                        <TableCell className="text-right">
                          <Link to="/receipts/$type/$id" params={{ type: "payment", id: p.id }} className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
                            <FileText className="h-3.5 w-3.5" /> Receipt
                          </Link>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <EmptyState icon={Wallet} title="No payments recorded" hint="Payments you make for rice appear here." />
            )}
          </div>
        </TabsContent>

        <TabsContent value="remittances" className="mt-4">
          <div className="coop-card overflow-hidden">
            {remittances.length ? (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Reference</TableHead>
                      <TableHead className="hidden sm:table-cell">Method</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {remittances.map((r) => (
                      <TableRow key={r.id}>
                        <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{dateOnly(r.collection_date)}</TableCell>
                        <TableCell className="font-mono text-xs">{r.ref_number}</TableCell>
                        <TableCell className="hidden text-sm capitalize sm:table-cell">{r.method}</TableCell>
                        <TableCell className="text-right text-sm font-semibold tabular-nums">{peso(r.amount)}</TableCell>
                        <TableCell className="text-right">
                          <Link to="/receipts/$type/$id" params={{ type: "remittance", id: r.id }} className="text-xs font-semibold text-primary hover:underline">
                            Receipt
                          </Link>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <EmptyState icon={Banknote} title="No remittances yet" hint="Money you turn over to the treasurer is recorded here." />
            )}
          </div>
        </TabsContent>

        <TabsContent value="commission" className="mt-4">
          <div className="coop-card overflow-hidden">
            {payouts.length ? (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Reference</TableHead>
                      <TableHead className="hidden sm:table-cell">Method</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {payouts.map((p) => (
                      <TableRow key={p.id}>
                        <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{dateOnly(p.payout_date)}</TableCell>
                        <TableCell className="font-mono text-xs">{p.ref_number}</TableCell>
                        <TableCell className="hidden text-sm capitalize sm:table-cell">{p.method}</TableCell>
                        <TableCell className="text-right text-sm font-semibold tabular-nums">{peso(p.amount)}</TableCell>
                        <TableCell className="text-right">
                          <Link to="/receipts/$type/$id" params={{ type: "payout", id: p.id }} className="text-xs font-semibold text-primary hover:underline">
                            Receipt
                          </Link>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <EmptyState icon={BadgePercent} title="No commission paid yet" hint="Commission approved by the treasurer appears here." />
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}