import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { BadgePercent, Plus, CheckCircle2, Wallet } from "lucide-react";
import { saveCommissionPolicy, approveCommission, payCommission } from "@/lib/actions";
import { useActor } from "@/lib/useActor";
import { can } from "@/lib/permissions";
import { useT } from "@/lib/i18n";
import { useList } from "@/lib/useList";
import { peso, num, dateOnly, todayISO } from "@/lib/format";
import PageHeader from "@/components/coop/PageHeader";
import StatCard from "@/components/coop/StatCard";
import StatusBadge from "@/components/coop/StatusBadge";
import EmptyState from "@/components/coop/EmptyState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";

export const Route = createFileRoute("/_authed/commissions")({
  component: CommissionsPage,
});

function PolicyDialog({ open, onOpenChange, products, members, onSaved }) {
  const { t } = useT();
  const save = useServerFn(saveCommissionPolicy);
  const [form, setForm] = useState({
    name: "Standard commission",
    method: "fixed_per_sack",
    rate: "30",
    product_id: "",
    member_record_id: "",
    effective_date: todayISO(),
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      await save({
        data: {
          name: form.name,
          method: form.method,
          rate: Number(form.rate),
          product_id: form.product_id || undefined,
          member_record_id: form.member_record_id || undefined,
          effective_date: form.effective_date,
          status: "active",
        },
      });
      toast.success("Commission policy saved.");
      onOpenChange(false);
      onSaved?.();
    } catch (err) {
      setError(err?.message || "The policy could not be saved.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display">New commission policy</DialogTitle>
          <DialogDescription>
            The most specific active policy applies: member-specific beats variety-specific, which beats the general rate.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Policy name</Label>
            <Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Method</Label>
              <Select value={form.method} onValueChange={(v) => setForm((f) => ({ ...f, method: v }))}>
                <SelectTrigger className="h-11"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="fixed_per_sack">Fixed per sack</SelectItem>
                  <SelectItem value="percent_of_price">% of selling price</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>{form.method === "fixed_per_sack" ? "Amount per sack" : "Percent"}</Label>
              <Input type="number" min="0" step="0.01" value={form.rate} onChange={(e) => setForm((f) => ({ ...f, rate: e.target.value }))} required />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Rice variety <span className="text-muted-foreground">(all if empty)</span></Label>
            <Select value={form.product_id} onValueChange={(v) => setForm((f) => ({ ...f, product_id: v }))}>
              <SelectTrigger className="h-11"><SelectValue placeholder="All varieties" /></SelectTrigger>
              <SelectContent>
                {products.map((p) => (
                  <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Specific member <span className="text-muted-foreground">(optional)</span></Label>
            <Select value={form.member_record_id} onValueChange={(v) => setForm((f) => ({ ...f, member_record_id: v }))}>
              <SelectTrigger className="h-11"><SelectValue placeholder="All members" /></SelectTrigger>
              <SelectContent>
                {members.map((m) => (
                  <SelectItem key={m.id} value={m.id}>{m.full_name} · {m.member_id}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Effective date</Label>
            <Input type="date" value={form.effective_date} onChange={(e) => setForm((f) => ({ ...f, effective_date: e.target.value }))} />
          </div>
          {error ? <p className="text-sm font-medium text-destructive">{error}</p> : null}
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>{t("common.cancel")}</Button>
            <Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save policy"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function CommissionsPage() {
  const { t } = useT();
  const { position } = useActor();
  const canManage = can(position, "commissions", "manage");
  const { rows: policies, refetch: refetchPolicies } = useList("CommissionPolicy", {}, { sort: "-created_date", limit: 100 });
  const { rows: earnings, refetch: refetchEarnings } = useList("CommissionEarning", {}, { sort: "-created_date", limit: 500 });
  const { rows: payouts, refetch: refetchPayouts } = useList("CommissionPayout", {}, { sort: "-created_date", limit: 200 });
  const { rows: products } = useList("RiceProduct", {}, { sort: "name", limit: 100 });
  const { rows: members } = useList("Member", {}, { sort: "full_name", limit: 500 });

  const [policyOpen, setPolicyOpen] = useState(false);
  const [busy, setBusy] = useState("");

  const approve = useServerFn(approveCommission);
  const pay = useServerFn(payCommission);

  const totals = useMemo(() => {
    const earned = earnings.reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const paid = payouts.reduce((s, p) => s + (Number(p.amount) || 0), 0);
    return {
      earned,
      paid,
      outstanding: Math.round((earned - paid) * 100) / 100,
      pending: earnings.filter((e) => e.status === "pending").reduce((s, e) => s + (Number(e.amount) || 0), 0),
    };
  }, [earnings, payouts]);

  const byMember = useMemo(() => {
    const map = new Map();
    earnings.forEach((e) => {
      const entry = map.get(e.member_id) || {
        member_id: e.member_id,
        member_name: e.member_name,
        member_record: members.find((m) => m.member_id === e.member_id),
        pending: 0,
        approved: 0,
        paid: 0,
        entries: 0,
      };
      entry[e.status] = (entry[e.status] || 0) + (Number(e.amount) || 0);
      entry.entries += 1;
      map.set(e.member_id, entry);
    });
    return [...map.values()].sort((a, b) => b.pending + b.approved - (a.pending + a.approved));
  }, [earnings, members]);

  const runApprove = async (row) => {
    if (!row.member_record) return toast.error("Member record not found.");
    setBusy(`a-${row.member_id}`);
    try {
      const res = await approve({ data: { member_record_id: row.member_record.id } });
      toast.success(`Approved ${res.approved} entries (${peso(res.total)}).`);
      refetchEarnings();
    } catch (err) {
      toast.error(err?.message || "Could not approve.");
    } finally {
      setBusy("");
    }
  };

  const runPay = async (row) => {
    if (!row.member_record) return toast.error("Member record not found.");
    setBusy(`p-${row.member_id}`);
    try {
      const res = await pay({ data: { member_record_id: row.member_record.id, method: "cash" } });
      toast.success(`Commission paid (${peso(res.total)}). Reference ${res.ref_number}.`);
      refetchEarnings();
      refetchPayouts();
    } catch (err) {
      toast.error(err?.message || "Could not record the payout.");
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="mx-auto max-w-[1180px] space-y-5">
      <PageHeader
        title={t("nav.commissions")}
        subtitle="Commission is paid by the cooperative and kept separate from sales proceeds."
        actions={
          canManage ? (
            <Button onClick={() => setPolicyOpen(true)}>
              <Plus className="mr-2 h-4 w-4" /> New policy
            </Button>
          ) : null
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Commission earned" value={peso(totals.earned)} hint="From recorded sales" icon={BadgePercent} />
        <StatCard label="Awaiting approval" value={peso(totals.pending)} hint="Pending treasurer approval" icon={BadgePercent} tone="amber" />
        <StatCard label="Paid out" value={peso(totals.paid)} hint="Recorded payouts" icon={Wallet} tone="blue" />
        <StatCard label="Still payable" value={peso(Math.max(totals.outstanding, 0))} hint="Outstanding obligation" icon={Wallet} tone="rose" />
      </div>

      <Tabs defaultValue="balances">
        <TabsList className="h-auto w-full flex-wrap justify-start gap-1 bg-transparent p-0">
          {[
            ["balances", "Member balances"],
            ["earnings", "Earnings"],
            ["payouts", "Payouts"],
            ["policies", "Policies"],
          ].map(([value, label]) => (
            <TabsTrigger
              key={value}
              value={value}
              className="rounded-full border border-border bg-white data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
            >
              {label}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="balances" className="mt-4">
          <div className="coop-card overflow-hidden">
            {byMember.length ? (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Member</TableHead>
                      <TableHead className="text-right">Pending</TableHead>
                      <TableHead className="text-right">Approved</TableHead>
                      <TableHead className="text-right">Paid</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {byMember.map((row) => (
                      <TableRow key={row.member_id}>
                        <TableCell>
                          <span className="block text-sm font-semibold">{row.member_name}</span>
                          <span className="block text-xs text-muted-foreground">{row.member_id}</span>
                        </TableCell>
                        <TableCell className="text-right text-sm tabular-nums">{peso(row.pending)}</TableCell>
                        <TableCell className="text-right text-sm tabular-nums">{peso(row.approved)}</TableCell>
                        <TableCell className="text-right text-sm tabular-nums">{peso(row.paid)}</TableCell>
                        <TableCell>
                          <div className="flex justify-end gap-1.5">
                            {canManage && row.pending > 0 ? (
                              <Button size="sm" variant="outline" disabled={busy === `a-${row.member_id}`} onClick={() => runApprove(row)}>
                                <CheckCircle2 className="mr-1 h-3.5 w-3.5" /> Approve
                              </Button>
                            ) : null}
                            {canManage && row.approved > 0 ? (
                              <Button size="sm" disabled={busy === `p-${row.member_id}`} onClick={() => runPay(row)}>
                                Pay {peso(row.approved)}
                              </Button>
                            ) : null}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <EmptyState icon={BadgePercent} title="No commission earned yet" hint="Commission is created automatically when a member records a sale." />
            )}
          </div>
        </TabsContent>

        <TabsContent value="earnings" className="mt-4">
          <div className="coop-card overflow-hidden">
            {earnings.length ? (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Member</TableHead>
                      <TableHead className="hidden sm:table-cell">Sale</TableHead>
                      <TableHead className="hidden md:table-cell">Rate</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {earnings.map((e) => (
                      <TableRow key={e.id}>
                        <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{dateOnly(e.earned_date)}</TableCell>
                        <TableCell className="text-sm font-medium">{e.member_name}</TableCell>
                        <TableCell className="hidden font-mono text-xs sm:table-cell">{e.sale_ref}</TableCell>
                        <TableCell className="hidden text-sm md:table-cell">
                          {e.method === "fixed_per_sack" ? `${peso(e.rate_applied)}/sack` : `${e.rate_applied}%`}
                        </TableCell>
                        <TableCell className="text-right text-sm font-semibold tabular-nums">{peso(e.amount)}</TableCell>
                        <TableCell><StatusBadge status={e.status} /></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <EmptyState icon={BadgePercent} title="No earnings yet" hint="Commission entries appear as members record sales." />
            )}
          </div>
        </TabsContent>

        <TabsContent value="payouts" className="mt-4">
          <div className="coop-card overflow-hidden">
            {payouts.length ? (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Reference</TableHead>
                      <TableHead>Member</TableHead>
                      <TableHead className="hidden sm:table-cell">Method</TableHead>
                      <TableHead className="hidden md:table-cell">Paid by</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {payouts.map((p) => (
                      <TableRow key={p.id}>
                        <TableCell className="whitespace-nowrap">
                          <span className="block font-mono text-xs">{p.ref_number}</span>
                          <span className="block text-[11px] text-muted-foreground">{dateOnly(p.payout_date)}</span>
                        </TableCell>
                        <TableCell className="text-sm font-medium">{p.member_name}</TableCell>
                        <TableCell className="hidden text-sm capitalize sm:table-cell">{p.method}</TableCell>
                        <TableCell className="hidden text-sm md:table-cell">{p.paid_by}</TableCell>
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
              <EmptyState icon={Wallet} title="No payouts yet" hint="Approved commissions can be paid out here." />
            )}
          </div>
        </TabsContent>

        <TabsContent value="policies" className="mt-4">
          <div className="coop-card overflow-hidden">
            {policies.length ? (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Policy</TableHead>
                      <TableHead>Method</TableHead>
                      <TableHead className="hidden sm:table-cell">Applies to</TableHead>
                      <TableHead className="hidden md:table-cell">Effective</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {policies.map((p) => (
                      <TableRow key={p.id}>
                        <TableCell className="text-sm font-semibold">{p.name}</TableCell>
                        <TableCell className="text-sm">
                          {p.method === "fixed_per_sack" ? `${peso(p.rate)} per sack` : `${p.rate}% of price`}
                        </TableCell>
                        <TableCell className="hidden text-sm sm:table-cell">
                          {[p.product_name, p.member_name].filter(Boolean).join(" · ") || "All varieties, all members"}
                        </TableCell>
                        <TableCell className="hidden text-sm text-muted-foreground md:table-cell">{dateOnly(p.effective_date)}</TableCell>
                        <TableCell><StatusBadge status={p.status} /></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <EmptyState
                icon={BadgePercent}
                title="No commission policy yet"
                hint="Set a commission rate so members earn from every sale."
                action={canManage ? <Button onClick={() => setPolicyOpen(true)}>Create policy</Button> : null}
              />
            )}
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            {num(policies.filter((p) => p.status === "active").length)} active policies. Commission is never deducted from the amount a member must remit.
          </p>
        </TabsContent>
      </Tabs>

      <PolicyDialog open={policyOpen} onOpenChange={setPolicyOpen} products={products} members={members} onSaved={refetchPolicies} />
    </div>
  );
}