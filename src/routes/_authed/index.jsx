import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";
import {
  Warehouse, Users, ReceiptText, Banknote, BadgePercent, PackageCheck, ArrowLeftRight,
  BookOpen, Boxes, Wallet, QrCode, ChevronRight, AlertCircle, Wheat,
} from "lucide-react";
import { useActor } from "@/lib/useActor";
import { useT } from "@/lib/i18n";
import { useList } from "@/lib/useList";
import { peso, num, manilaToday, dateOnly } from "@/lib/format";
import PageHeader from "@/components/coop/PageHeader";
import StatCard from "@/components/coop/StatCard";
import MiniBars from "@/components/coop/MiniBars";
import StatusBadge from "@/components/coop/StatusBadge";
import EmptyState from "@/components/coop/EmptyState";

export const Route = createFileRoute("/_authed/")({
  component: Home,
});

const sum = (rows, key) => Math.round(rows.reduce((s, r) => s + (Number(r[key]) || 0), 0) * 100) / 100;

function QuickAction({ to, icon: Icon, label }) {
  return (
    <Link
      to={to}
      className="group flex items-center gap-3 rounded-xl border border-border bg-white p-3.5 transition-colors hover:border-primary/30 hover:bg-secondary/40"
    >
      <span className="grid h-10 w-10 place-items-center rounded-xl bg-secondary text-primary">
        <Icon className="h-[18px] w-[18px]" strokeWidth={1.9} />
      </span>
      <span className="flex-1 text-sm font-medium text-foreground">{label}</span>
      <ChevronRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}

function OfficerHome() {
  const { t } = useT();
  const { rows: products } = useList("RiceProduct", {}, { sort: "name", limit: 100 });
  const { rows: memberStock } = useList("MemberInventory", {}, { limit: 500 });
  const { rows: sales } = useList("RiceSale", {}, { limit: 500 });
  const { rows: distributions } = useList("RiceDistribution", {}, { limit: 500 });
  const { rows: remittances } = useList("Remittance", {}, { limit: 500 });
  const { rows: earnings } = useList("CommissionEarning", {}, { limit: 500 });
  const { rows: payouts } = useList("CommissionPayout", {}, { limit: 500 });
  const { rows: members } = useList("Member", {}, { limit: 500 });
  const { rows: pendingTransfers } = useList("RiceTransfer", { status: "pending" }, { limit: 100 });

  const stats = useMemo(() => {
    const stock = sum(products, "stock_sacks");
    const withMembers = Math.round(memberStock.reduce((s, r) => s + (Number(r.qty_available) || 0), 0) * 100) / 100;
    const proceeds = sum(sales, "total_amount");
    const outstanding = sum(sales, "balance");
    const collected = sum(remittances, "amount");
    const commissionOwed = sum(earnings, "amount") - sum(payouts, "amount");
    const activeMembers = members.filter((m) => m.status === "active").length;
    const lowStock = products.filter((p) => Number(p.stock_sacks) <= Number(p.low_stock_level ?? 0));

    const buckets = new Map();
    distributions.forEach((d) => {
      const raw = d.distribution_date || d.created_date;
      const key = String(raw).slice(0, 7);
      buckets.set(key, (buckets.get(key) || 0) + (Number(d.quantity) || 0));
    });
    const monthly = [...buckets.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-7)
      .map(([key, value]) => ({
        label: new Date(`${key}-01T00:00:00`).toLocaleDateString("en-PH", { month: "short" }),
        value,
      }));

    const activity = [
      ...distributions.map((d) => ({
        id: `d-${d.id}`, ref: d.ref_number, who: d.member_name,
        what: `${num(d.quantity)} sacks · ${d.product_name}`,
        amount: d.total_amount, status: d.payment_status, date: d.created_date,
      })),
      ...sales.map((s) => ({
        id: `s-${s.id}`, ref: s.ref_number, who: s.member_name,
        what: `${num(s.quantity)} sacks sold`, amount: s.total_amount,
        status: s.remittance_status, date: s.created_date,
      })),
      ...remittances.map((r) => ({
        id: `r-${r.id}`, ref: r.ref_number, who: r.member_name,
        what: "Remittance received", amount: r.amount, status: r.status, date: r.created_date,
      })),
    ]
      .sort((a, b) => String(b.date).localeCompare(String(a.date)))
      .slice(0, 6);

    return { stock, withMembers, proceeds, outstanding, collected, commissionOwed, activeMembers, lowStock, monthly, activity };
  }, [products, memberStock, sales, distributions, remittances, earnings, payouts, members]);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label={t("dash.totalStock")} value={`${num(stats.stock)} ${t("common.sacks")}`} hint={`${products.length} rice varieties`} icon={Warehouse} />
        <StatCard label={t("dash.distributed")} value={`${num(stats.withMembers)} ${t("common.sacks")}`} hint="Held by members today" icon={PackageCheck} tone="blue" />
        <StatCard label={t("dash.proceeds")} value={peso(stats.proceeds)} hint={`${peso(stats.collected)} already collected`} icon={ReceiptText} />
        <StatCard label={t("dash.outstanding")} value={peso(stats.outstanding)} hint="Still to be collected" icon={Banknote} tone="rose" />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="coop-card p-5 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold">{t("dash.monthlyDistribution")}</h2>
            <span className="text-xs text-muted-foreground">sacks</span>
          </div>
          <div className="mt-5">
            {stats.monthly.length ? (
              <MiniBars data={stats.monthly} />
            ) : (
              <p className="py-10 text-center text-sm text-muted-foreground">No rice has been distributed yet.</p>
            )}
          </div>
        </div>

        <div className="coop-card p-5">
          <h2 className="font-display text-lg font-semibold">{t("dash.needsAttention")}</h2>
          <ul className="mt-4 space-y-3">
            <li className="rounded-xl border border-border/70 bg-background/60 p-3">
              <p className="text-sm font-medium leading-snug">{pendingTransfers.length} rice transfer{pendingTransfers.length === 1 ? "" : "s"} waiting for confirmation</p>
              <p className="mt-0.5 text-xs text-muted-foreground">Members have not confirmed receipt yet</p>
            </li>
            <li className="rounded-xl border border-border/70 bg-background/60 p-3">
              <p className="text-sm font-medium leading-snug">Outstanding remittances: {peso(stats.outstanding)}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">Sales proceeds not yet turned over</p>
            </li>
            <li className="rounded-xl border border-border/70 bg-background/60 p-3">
              <p className="text-sm font-medium leading-snug">
                {stats.lowStock.length ? `${stats.lowStock.length} rice varieties are low on stock` : "All rice varieties are above their low-stock level"}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {stats.lowStock.length ? stats.lowStock.map((p) => p.name).join(", ") : "Warehouse stock is healthy"}
              </p>
            </li>
          </ul>
          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-border pt-4">
            <div>
              <p className="coop-label">{t("dash.members")}</p>
              <p className="mt-1 font-display text-xl font-semibold tabular-nums">{stats.activeMembers}</p>
            </div>
            <div>
              <p className="coop-label">{t("dash.commissionPayable")}</p>
              <p className="mt-1 font-display text-xl font-semibold tabular-nums">{peso(Math.max(stats.commissionOwed, 0))}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="coop-card overflow-hidden lg:col-span-2">
          <div className="flex items-center justify-between px-5 pt-5">
            <h2 className="font-display text-lg font-semibold">{t("dash.recentActivity")}</h2>
            <Link to="/receipts" className="text-xs font-medium text-primary hover:underline">{t("common.viewAll")}</Link>
          </div>
          {stats.activity.length ? (
            <ul className="mt-3 divide-y divide-border/70">
              {stats.activity.map((row) => (
                <li key={row.id} className="flex items-center gap-3 px-5 py-3.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">{row.who}</p>
                    <p className="truncate text-xs text-muted-foreground">{row.ref} · {row.what} · {dateOnly(row.date)}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold tabular-nums">{peso(row.amount)}</p>
                    <StatusBadge status={row.status} className="mt-1" />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={Wheat}
              title="No transactions yet"
              hint="Add rice stock, then distribute to members to see activity here."
              action={<Link to="/stock-management" className="text-sm font-semibold text-primary hover:underline">Add rice stock</Link>}
            />
          )}
        </div>

        <div className="coop-card p-5">
          <h2 className="font-display text-lg font-semibold">{t("dash.quickActions")}</h2>
          <div className="mt-4 space-y-2.5">
            <QuickAction to="/rice-distribution" icon={PackageCheck} label={t("dash.action.distribute")} />
            <QuickAction to="/remittance-tracking" icon={Banknote} label={t("dash.action.collection")} />
            <QuickAction to="/members" icon={Users} label={t("dash.action.member")} />
            <QuickAction to="/stock-management" icon={Warehouse} label={t("dash.action.stock")} />
          </div>
        </div>
      </div>
    </div>
  );
}

function MemberHome() {
  const { t } = useT();
  const { member } = useActor();
  const mid = member?.member_id;
  const { rows: stock } = useList("MemberInventory", { member_id: mid }, { limit: 100 });
  const { rows: sales } = useList("RiceSale", { member_id: mid }, { limit: 300 });
  const { rows: remittances } = useList("Remittance", { member_id: mid }, { limit: 300 });
  const { rows: earnings } = useList("CommissionEarning", { member_id: mid }, { limit: 300 });
  const { rows: payouts } = useList("CommissionPayout", { member_id: mid }, { limit: 300 });
  const { rows: incoming } = useList("RiceTransfer", { to_member_email: member?.user_email ?? "", status: "pending" }, { limit: 50 });

  const stats = useMemo(() => {
    const onHand = Math.round(stock.reduce((s, r) => s + (Number(r.qty_available) || 0) - (Number(r.qty_reserved) || 0), 0) * 100) / 100;
    const outstanding = Math.round((sum(sales, "total_amount") - sum(remittances, "amount")) * 100) / 100;
    const commission = Math.round((sum(earnings, "amount") - sum(payouts, "amount")) * 100) / 100;
    const sold = sum(sales, "quantity");
    const recent = [
      ...sales.map((s) => ({ id: s.id, what: `Sold ${num(s.quantity)} sacks of ${s.product_name}`, ref: s.ref_number, status: s.remittance_status, date: s.created_date })),
      ...remittances.map((r) => ({ id: r.id, what: `Remitted ${peso(r.amount)}`, ref: r.ref_number, status: r.status, date: r.created_date })),
      ...earnings.map((e) => ({ id: e.id, what: `Commission ${peso(e.amount)}`, ref: e.sale_ref, status: e.status, date: e.created_date })),
    ].sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 6);
    return { onHand, outstanding, commission, sold, recent };
  }, [stock, sales, remittances, earnings, payouts]);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label={t("dash.myRice")} value={`${num(stats.onHand)} ${t("common.sacks")}`} hint="Ready to sell or transfer" icon={Boxes} />
        <StatCard label={t("dash.myToRemit")} value={peso(stats.outstanding)} hint="Turn over to the treasurer" icon={Wallet} tone="rose" />
        <StatCard label={t("dash.myCommission")} value={peso(stats.commission)} hint="Still to be paid to you" icon={BadgePercent} tone="amber" />
        <StatCard label={t("dash.mySales")} value={`${num(stats.sold)} ${t("common.sacks")}`} hint="Sold in total" icon={ReceiptText} tone="blue" />
      </div>

      {incoming.length ? (
        <Link
          to="/transfers"
          className="flex items-center gap-3 rounded-2xl border border-[#E9D9AE] bg-[#FBF1DC] px-4 py-3.5 text-[#6B4A0F]"
        >
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span className="flex-1 text-sm font-medium">
            {incoming.length} rice transfer{incoming.length === 1 ? "" : "s"} waiting for your confirmation
          </span>
          <ChevronRight className="h-4 w-4" />
        </Link>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="coop-card overflow-hidden lg:col-span-2">
          <div className="flex items-center justify-between px-5 pt-5">
            <h2 className="font-display text-lg font-semibold">{t("dash.recentActivity")}</h2>
            <Link to="/passbook" className="text-xs font-medium text-primary hover:underline">{t("nav.myPassbook")}</Link>
          </div>
          {stats.recent.length ? (
            <ul className="mt-3 divide-y divide-border/70">
              {stats.recent.map((row) => (
                <li key={row.id} className="flex items-center gap-3 px-5 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{row.what}</p>
                    <p className="truncate text-xs text-muted-foreground">{row.ref} · {dateOnly(row.date)}</p>
                  </div>
                  <StatusBadge status={row.status} />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={Wheat}
              title="Nothing recorded yet"
              hint="Once rice is distributed to you, your transactions appear here."
            />
          )}
        </div>
        <div className="coop-card p-5">
          <h2 className="font-display text-lg font-semibold">{t("dash.quickActions")}</h2>
          <div className="mt-4 space-y-2.5">
            <QuickAction to="/sales-entry" icon={ReceiptText} label={t("dash.action.sale")} />
            <QuickAction to="/transfers" icon={ArrowLeftRight} label={t("dash.action.transfer")} />
            <QuickAction to="/passbook" icon={BookOpen} label={t("dash.action.passbook")} />
            <QuickAction to="/my-qr" icon={QrCode} label={t("dash.action.qr")} />
          </div>
        </div>
      </div>
    </div>
  );
}

export function Home() {
  const { t } = useT();
  const { isOfficer, displayName, position } = useActor();
  const firstName = (displayName || "").split(" ")[0] || "ka-coop";

  return (
    <div className="mx-auto max-w-[1180px] space-y-6">
      <PageHeader
        title={`${t("dash.greeting")}, ${firstName}`}
        subtitle={`${t(`role.${position}`)} · ${manilaToday()}`}
      />
      {isOfficer ? <OfficerHome /> : <MemberHome />}
    </div>
  );
}