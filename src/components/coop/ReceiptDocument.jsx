import { useState } from "react";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { peso, dateTime } from "@/lib/format";
import StatusBadge from "@/components/coop/StatusBadge";
import { Wheat } from "lucide-react";

const TITLES = {
  distribution: "Rice Distribution Receipt",
  sale: "Rice Sale Receipt",
  transfer: "Rice Transfer Receipt",
  remittance: "Collection Receipt",
  payout: "Commission Payout Receipt",
  adjustment: "Inventory Adjustment Slip",
  payment: "Rice Payment Receipt",
};

function detailsFor(type, r) {
  switch (type) {
    case "distribution":
      return {
        member: r.member_name,
        memberId: r.member_id,
        date: r.distribution_date,
        lines: [
          ["Rice variety", r.product_name],
          ["Sack size", r.sack_weight_kg ? `${r.sack_weight_kg} kg` : "—"],
          ["Quantity", `${r.quantity} sacks`],
          ["Price per sack", peso(r.price_per_sack)],
        ],
        total: r.total_amount,
        paid: r.amount_paid,
        balance: r.balance,
        status: r.payment_status,
        processedBy: r.distributed_by,
        remarks: r.remarks,
        footerNote: "Payment for rice is recorded separately from the rice received.",
      };
    case "sale":
      return {
        member: r.member_name,
        memberId: r.member_id,
        date: r.sale_date,
        lines: [
          ["Rice variety", r.product_name],
          ["Sack size", r.sack_weight_kg ? `${r.sack_weight_kg} kg` : "—"],
          ["Quantity", `${r.quantity} sacks`],
          ["Price per sack", peso(r.price_per_sack)],
          ["Customer", r.customer_name || "—"],
        ],
        total: r.total_amount,
        paid: r.remitted_amount,
        balance: r.balance,
        status: r.remittance_status,
        processedBy: r.member_name,
        remarks: r.remarks,
        footerNote: "All sales proceeds belong to the cooperative and must be remitted to the treasurer.",
      };
    case "transfer":
      return {
        member: `${r.from_member_name} → ${r.to_member_name}`,
        memberId: `${r.from_member_id} → ${r.to_member_id}`,
        date: r.completed_date || r.created_date,
        lines: [
          ["Rice variety", r.product_name],
          ["Sack size", r.sack_weight_kg ? `${r.sack_weight_kg} kg` : "—"],
          ["Quantity", `${r.quantity} sacks`],
          ["Sender", r.from_member_name],
          ["Receiver", r.to_member_name],
        ],
        total: null,
        paid: null,
        balance: null,
        status: r.status,
        processedBy: r.to_member_name,
        remarks: r.note,
        footerNote: "This transfer is complete only once the receiving member confirms receipt.",
      };
    case "remittance":
      return {
        member: r.member_name,
        memberId: r.member_id,
        date: r.collection_date,
        lines: [
          ["Collection method", r.method],
          ["Official receipt no.", r.or_number || "—"],
        ],
        total: r.amount,
        paid: r.amount,
        balance: null,
        status: r.status,
        processedBy: r.received_by,
        remarks: r.remarks,
        footerNote: "Sales proceeds received on behalf of the cooperative.",
      };
    case "payout":
      return {
        member: r.member_name,
        memberId: r.member_id,
        date: r.payout_date,
        lines: [["Payout method", r.method]],
        total: r.amount,
        paid: r.amount,
        balance: null,
        status: "paid",
        processedBy: r.paid_by,
        remarks: r.remarks,
        footerNote: "Commission paid to the member, separate from sales proceeds.",
      };
    case "adjustment":
      return {
        member: "Cooperative warehouse",
        memberId: "—",
        date: r.created_date,
        lines: [
          ["Adjustment type", r.type],
          ["Rice variety", r.product_name],
          ["Quantity", `${r.quantity} sacks`],
          ["Stock before", `${r.previous_stock}`],
          ["Stock after", `${r.new_stock}`],
        ],
        total: null,
        paid: null,
        balance: null,
        status: "completed",
        processedBy: r.performed_by,
        remarks: r.remarks,
        footerNote: "Authorised inventory correction. The original record is preserved.",
      };
    default:
      return {
        member: r.member_name,
        memberId: r.member_id,
        date: r.payment_date,
        lines: [["Payment method", r.method], ["For", r.distribution_ref || "Rice distribution"]],
        total: r.amount,
        paid: r.amount,
        balance: null,
        status: "paid",
        processedBy: r.received_by,
        remarks: r.remarks,
        footerNote: "Payment received for rice previously delivered.",
      };
  }
}

export default function ReceiptDocument({ type, record, settings }) {
  const [compact, setCompact] = useState(false);
  if (!record) return null;
  const d = detailsFor(type, record);
  const coop = settings?.coop_name || "Cooperative Bigasan";

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-full border border-border bg-white p-0.5">
          <button
            type="button"
            onClick={() => setCompact(false)}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold ${!compact ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
          >
            A4
          </button>
          <button
            type="button"
            onClick={() => setCompact(true)}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold ${compact ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
          >
            Thermal
          </button>
        </div>
        <Button onClick={() => window.print()}>
          <Printer className="mr-2 h-4 w-4" /> Print / Save PDF
        </Button>
      </div>

      <div className={`mx-auto w-full rounded-2xl border border-border bg-white p-6 shadow-sm ${compact ? "max-w-[380px] text-[13px]" : "max-w-[720px]"}`}>
        <div className="flex items-start justify-between gap-4 border-b border-dashed border-border pb-4">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-primary text-primary-foreground">
              <Wheat className="h-5 w-5" />
            </span>
            <div>
              <p className="font-display text-base font-semibold leading-tight">{coop}</p>
              {settings?.address ? <p className="text-[11px] text-muted-foreground">{settings.address}</p> : null}
              {settings?.contact_number ? <p className="text-[11px] text-muted-foreground">{settings.contact_number}</p> : null}
            </div>
          </div>
          <div className="text-right">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {TITLES[type] ?? "Receipt"}
            </p>
            <p className="font-mono text-sm font-semibold">{record.ref_number || "—"}</p>
            <p className="text-[11px] text-muted-foreground">{dateTime(d.date)}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 border-b border-dashed border-border py-4">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Member</p>
            <p className="text-sm font-semibold">{d.member || "—"}</p>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Member ID</p>
            <p className="text-sm font-semibold">{d.memberId || "—"}</p>
          </div>
        </div>

        <dl className="divide-y divide-border/70 py-2">
          {d.lines.map(([label, value]) => (
            <div key={label} className="flex items-center justify-between gap-3 py-2">
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="text-sm font-medium">{value}</dd>
            </div>
          ))}
        </dl>

        <div className="space-y-1.5 border-t border-dashed border-border pt-3">
          {d.total !== null && d.total !== undefined ? (
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold">Total amount</span>
              <span className="font-display text-lg font-semibold tabular-nums">{peso(d.total)}</span>
            </div>
          ) : null}
          {d.paid !== null && d.paid !== undefined ? (
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Amount paid / received</span>
              <span className="font-medium tabular-nums">{peso(d.paid)}</span>
            </div>
          ) : null}
          {d.balance !== null && d.balance !== undefined ? (
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Remaining balance</span>
              <span className="font-semibold tabular-nums">{peso(d.balance)}</span>
            </div>
          ) : null}
          {d.status ? (
            <div className="flex items-center justify-between pt-1">
              <span className="text-sm text-muted-foreground">Status</span>
              <StatusBadge status={d.status} />
            </div>
          ) : null}
        </div>

        {d.remarks ? (
          <p className="mt-3 rounded-lg bg-background px-3 py-2 text-xs text-muted-foreground">
            Remarks: {d.remarks}
          </p>
        ) : null}

        <div className="mt-5 flex items-end justify-between gap-4 border-t border-dashed border-border pt-4">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Processed by</p>
            <p className="text-sm font-medium">{d.processedBy || "—"}</p>
          </div>
          <div className="text-right">
            <div className="mb-1 h-8 w-36 border-b border-foreground/40" />
            <p className="text-[11px] text-muted-foreground">Signature</p>
          </div>
        </div>

        <p className="mt-4 text-center text-[10px] leading-relaxed text-muted-foreground">
          {settings?.receipt_footer || d.footerNote}
        </p>
      </div>
    </div>
  );
}