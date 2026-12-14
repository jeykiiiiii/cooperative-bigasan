import { useMemo } from "react";
import { Boxes, Wallet, BadgePercent } from "lucide-react";
import { useList } from "@/lib/useList";
import { peso, num, dateOnly } from "@/lib/format";
import StatCard from "@/components/coop/StatCard";
import StatusBadge from "@/components/coop/StatusBadge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";

function runningLedger(entries) {
  let balance = 0;
  return entries
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))
    .map((e) => {
      const before = balance;
      balance = Math.round((balance + e.added - e.deducted) * 100) / 100;
      return { ...e, before, after: balance };
    });
}

export default function PassbookView({ memberId }) {
  const { rows: distributions } = useList("RiceDistribution", { member_id: memberId });
  const { rows: sales } = useList("RiceSale", { member_id: memberId });
  const { rows: remittances } = useList("Remittance", { member_id: memberId }, { sort: "-collection_date", limit: 300 });
  const { rows: distPayments } = useList("DistributionPayment", { member_id: memberId }, { sort: "-payment_date", limit: 300 });
  const { rows: transfersOut } = useList("RiceTransfer", { from_member_id: memberId });
  const { rows: transfersIn } = useList("RiceTransfer", { to_member_id: memberId });
  const { rows: earnings } = useList("CommissionEarning", { member_id: memberId }, { sort: "-earned_date", limit: 300 });
  const { rows: payouts } = useList("CommissionPayout", { member_id: memberId }, { sort: "-payout_date", limit: 300 });
  const { rows: stock } = useList("MemberInventory", { member_id: memberId });

  const totals = useMemo(() => {
    const sum = (rows, key) => Math.round(rows.reduce((s, r) => s + (Number(r[key]) || 0), 0) * 100) / 100;
    const completedOut = transfersOut.filter((t) => t.status === "completed");
    const completedIn = transfersIn.filter((t) => t.status === "completed");
    const proceeds = sum(sales, "total_amount");
    const remitted = sum(remittances, "amount");
    const riceCharges = sum(distributions, "total_amount");
    const ricePaid = sum(distPayments, "amount");
    const earned = sum(earnings, "amount");
    const paid = sum(payouts, "amount");
    return {
      onHand: Math.round(stock.reduce((s, r) => s + (Number(r.qty_available) || 0) - (Number(r.qty_reserved) || 0), 0) * 100) / 100,
      reserved: sum(stock, "qty_reserved"),
      received: sum(distributions, "quantity") + sum(completedIn, "quantity"),
      sold: sum(sales, "quantity"),
      transferredOut: sum(completedOut, "quantity"),
      transferredIn: sum(completedIn, "quantity"),
      proceeds,
      remitted,
      outstanding: Math.round((proceeds - remitted) * 100) / 100,
      riceCharges,
      ricePaid,
      riceBalance: Math.round((riceCharges - ricePaid) * 100) / 100,
      earned,
      paid,
      commissionBalance: Math.round((earned - paid) * 100) / 100,
    };
  }, [distributions, sales, remittances, distPayments, transfersIn, transfersOut, earnings, payouts, stock]);

  const riceLedger = useMemo(() => {
    const entries = [];
    distributions.forEach((d) =>
      entries.push({
        date: d.distribution_date || d.created_date,
        ref: d.ref_number,
        desc: `Rice received from the cooperative`,
        product: d.product_name,
        added: d.quantity,
        deducted: 0,
        status: "completed",
      })
    );
    transfersIn.filter((t) => t.status === "completed").forEach((t) =>
      entries.push({
        date: t.completed_date || t.created_date,
        ref: t.ref_number,
        desc: `Received from ${t.from_member_name}`,
        product: t.product_name,
        added: t.quantity,
        deducted: 0,
        status: t.status,
      })
    );
    transfersOut.filter((t) => t.status === "completed").forEach((t) =>
      entries.push({
        date: t.completed_date || t.created_date,
        ref: t.ref_number,
        desc: `Transferred to ${t.to_member_name}`,
        product: t.product_name,
        added: 0,
        deducted: t.quantity,
        status: t.status,
      })
    );
    sales.forEach((s) =>
      entries.push({
        date: s.sale_date || s.created_date,
        ref: s.ref_number,
        desc: `Sold${s.customer_name ? ` to ${s.customer_name}` : ""}`,
        product: s.product_name,
        added: 0,
        deducted: s.quantity,
        status: "completed",
      })
    );
    return runningLedger(entries);
  }, [distributions, transfersIn, transfersOut, sales]);

  const riceMoneyLedger = useMemo(() => {
    const entries = [];
    distributions.forEach((d) =>
      entries.push({
        date: d.distribution_date || d.created_date,
        ref: d.ref_number,
        desc: `Rice charged — ${d.product_name}`,
        added: d.total_amount,
        deducted: 0,
      })
    );
    distPayments.forEach((p) =>
      entries.push({
        date: p.payment_date || p.created_date,
        ref: p.ref_number,
        desc: `Payment for ${p.distribution_ref || "rice"}`,
        added: 0,
        deducted: p.amount,
      })
    );
    return runningLedger(entries);
  }, [distributions, distPayments]);

  const proceedsLedger = useMemo(() => {
    const entries = [];
    sales.forEach((s) =>
      entries.push({
        date: s.sale_date || s.created_date,
        ref: s.ref_number,
        desc: `Sales proceeds — ${s.product_name}`,
        added: s.total_amount,
        deducted: 0,
      })
    );
    remittances.forEach((r) =>
      entries.push({
        date: r.collection_date || r.created_date,
        ref: r.ref_number,
        desc: "Remitted to the treasurer",
        added: 0,
        deducted: r.amount,
      })
    );
    return runningLedger(entries);
  }, [sales, remittances]);

  const commissionLedger = useMemo(() => {
    const entries = [];
    earnings.forEach((e) =>
      entries.push({
        date: e.earned_date || e.created_date,
        ref: e.sale_ref,
        desc: `Commission earned — ${e.product_name}`,
        added: e.amount,
        deducted: 0,
      })
    );
    payouts.forEach((p) =>
      entries.push({
        date: p.payout_date || p.created_date,
        ref: p.ref_number,
        desc: "Commission paid out",
        added: 0,
        deducted: p.amount,
      })
    );
    return runningLedger(entries);
  }, [earnings, payouts]);

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Rice on hand"
          value={`${num(totals.onHand)} sacks`}
          hint={totals.reserved ? `${num(totals.reserved)} sacks reserved for transfers` : "Ready to sell or transfer"}
          icon={Boxes}
        />
        <StatCard
          label="Still to remit"
          value={peso(totals.outstanding)}
          hint={`${peso(totals.remitted)} already remitted`}
          icon={Wallet}
          tone="rose"
        />
        <StatCard
          label="Commission unpaid"
          value={peso(totals.commissionBalance)}
          hint={`${peso(totals.earned)} earned in total`}
          icon={BadgePercent}
          tone="amber"
        />
      </div>

      <div className="coop-card p-5">
        <h3 className="font-display text-base font-semibold">Rice account summary</h3>
        <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {[
            ["Total received", `${num(totals.received)} sacks`],
            ["From other members", `${num(totals.transferredIn)} sacks`],
            ["Sold", `${num(totals.sold)} sacks`],
            ["Transferred out", `${num(totals.transferredOut)} sacks`],
            ["Sales proceeds", peso(totals.proceeds)],
            ["Rice payment balance", peso(totals.riceBalance)],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="coop-label">{label}</dt>
              <dd className="mt-1 text-sm font-semibold tabular-nums text-foreground">{value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <Tabs defaultValue="rice" className="w-full">
        <TabsList className="h-auto w-full flex-wrap justify-start gap-1 bg-transparent p-0">
          <TabsTrigger value="rice" className="rounded-full border border-border bg-white data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
            Rice inventory
          </TabsTrigger>
          <TabsTrigger value="money" className="rounded-full border border-border bg-white data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
            Sales &amp; remittance
          </TabsTrigger>
          <TabsTrigger value="commission" className="rounded-full border border-border bg-white data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
            Commission
          </TabsTrigger>
        </TabsList>

        <TabsContent value="rice" className="mt-4">
          <div className="coop-card overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Reference</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead className="hidden sm:table-cell">Variety</TableHead>
                  <TableHead className="text-right">Added</TableHead>
                  <TableHead className="text-right">Deducted</TableHead>
                  <TableHead className="hidden text-right md:table-cell">Before</TableHead>
                  <TableHead className="text-right">Balance</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {riceLedger.length ? (
                  riceLedger.map((e) => (
                    <TableRow key={`${e.ref}-${e.desc}-${e.date}`}>
                      <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{dateOnly(e.date)}</TableCell>
                      <TableCell className="whitespace-nowrap font-mono text-xs">{e.ref}</TableCell>
                      <TableCell className="text-sm">{e.desc}</TableCell>
                      <TableCell className="hidden text-sm sm:table-cell">{e.product}</TableCell>
                      <TableCell className="text-right text-sm font-semibold tabular-nums text-primary">
                        {e.added ? `+${num(e.added)}` : "—"}
                      </TableCell>
                      <TableCell className="text-right text-sm font-semibold tabular-nums text-[#8A3A2B]">
                        {e.deducted ? `−${num(e.deducted)}` : "—"}
                      </TableCell>
                      <TableCell className="hidden text-right text-sm tabular-nums text-muted-foreground md:table-cell">
                        {num(e.before)}
                      </TableCell>
                      <TableCell className="text-right text-sm font-semibold tabular-nums">{num(e.after)}</TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={8} className="py-10 text-center text-sm text-muted-foreground">
                      No rice movements yet.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {stock.map((s) => (
              <div key={s.id} className="coop-card p-4">
                <p className="text-sm font-semibold text-foreground">{s.product_name}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {s.sack_weight_kg ? `${s.sack_weight_kg}kg per sack` : "Sack size not set"}
                </p>
                <p className="mt-2 font-display text-xl font-semibold tabular-nums">
                  {num(s.qty_available)} <span className="text-sm font-normal text-muted-foreground">sacks</span>
                </p>
                {s.qty_reserved ? (
                  <p className="text-xs text-[#8A5B12]">{num(s.qty_reserved)} sacks reserved</p>
                ) : null}
              </div>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="money" className="mt-4 space-y-5">
          <div>
            <h4 className="mb-2 text-sm font-semibold text-foreground">Sales proceeds &amp; remittances</h4>
            <div className="coop-card overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Reference</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead className="text-right">Proceeds</TableHead>
                    <TableHead className="text-right">Remitted</TableHead>
                    <TableHead className="text-right">Balance</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {proceedsLedger.length ? (
                    proceedsLedger.map((e) => (
                      <TableRow key={`${e.ref}-${e.date}-${e.desc}`}>
                        <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{dateOnly(e.date)}</TableCell>
                        <TableCell className="whitespace-nowrap font-mono text-xs">{e.ref}</TableCell>
                        <TableCell className="text-sm">{e.desc}</TableCell>
                        <TableCell className="text-right text-sm tabular-nums">{e.added ? peso(e.added) : "—"}</TableCell>
                        <TableCell className="text-right text-sm tabular-nums">{e.deducted ? peso(e.deducted) : "—"}</TableCell>
                        <TableCell className="text-right text-sm font-semibold tabular-nums">{peso(e.after)}</TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={6} className="py-10 text-center text-sm text-muted-foreground">
                        No sales or remittances yet.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </div>

          <div>
            <h4 className="mb-2 text-sm font-semibold text-foreground">Rice payments to the cooperative</h4>
            <div className="coop-card overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Reference</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead className="text-right">Charged</TableHead>
                    <TableHead className="text-right">Paid</TableHead>
                    <TableHead className="text-right">Balance</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {riceMoneyLedger.length ? (
                    riceMoneyLedger.map((e) => (
                      <TableRow key={`${e.ref}-${e.date}-${e.desc}`}>
                        <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{dateOnly(e.date)}</TableCell>
                        <TableCell className="whitespace-nowrap font-mono text-xs">{e.ref}</TableCell>
                        <TableCell className="text-sm">{e.desc}</TableCell>
                        <TableCell className="text-right text-sm tabular-nums">{e.added ? peso(e.added) : "—"}</TableCell>
                        <TableCell className="text-right text-sm tabular-nums">{e.deducted ? peso(e.deducted) : "—"}</TableCell>
                        <TableCell className="text-right text-sm font-semibold tabular-nums">{peso(e.after)}</TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={6} className="py-10 text-center text-sm text-muted-foreground">
                        No rice payments yet.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="commission" className="mt-4">
          <div className="coop-card overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Reference</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead className="text-right">Earned</TableHead>
                  <TableHead className="text-right">Paid</TableHead>
                  <TableHead className="text-right">Balance</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {commissionLedger.length ? (
                  commissionLedger.map((e) => (
                    <TableRow key={`${e.ref}-${e.date}-${e.desc}`}>
                      <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{dateOnly(e.date)}</TableCell>
                      <TableCell className="whitespace-nowrap font-mono text-xs">{e.ref}</TableCell>
                      <TableCell className="text-sm">{e.desc}</TableCell>
                      <TableCell className="text-right text-sm tabular-nums">{e.added ? peso(e.added) : "—"}</TableCell>
                      <TableCell className="text-right text-sm tabular-nums">{e.deducted ? peso(e.deducted) : "—"}</TableCell>
                      <TableCell className="text-right text-sm font-semibold tabular-nums">{peso(e.after)}</TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={6} className="py-10 text-center text-sm text-muted-foreground">
                      No commission yet.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {earnings.slice(0, 8).map((e) => (
              <div key={e.id} className="rounded-xl border border-border bg-white px-3 py-2">
                <p className="text-xs text-muted-foreground">{e.sale_ref}</p>
                <p className="text-sm font-semibold tabular-nums">{peso(e.amount)}</p>
                <StatusBadge status={e.status} className="mt-1" />
              </div>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}