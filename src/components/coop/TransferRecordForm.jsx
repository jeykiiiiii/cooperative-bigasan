import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ArrowLeftRight } from "lucide-react";
import { recordMemberTransfer } from "@/lib/actions";
import { useList } from "@/lib/useList";
import { num } from "@/lib/format";
import MemberPicker from "@/components/coop/MemberPicker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";

export default function TransferRecordForm({ onSaved }) {
  const save = useServerFn(recordMemberTransfer);
  const [fromMember, setFromMember] = useState(null);
  const [toMember, setToMember] = useState(null);
  const [productId, setProductId] = useState("");
  const [quantity, setQuantity] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const { rows: stock } = useList(
    "MemberInventory",
    { member_id: fromMember?.member_id ?? "__none__" },
    { enabled: !!fromMember, limit: 100 }
  );

  useEffect(() => {
    setProductId("");
  }, [fromMember?.id]);

  const row = stock.find((s) => s.product_id === productId);
  const available = row
    ? Math.round(((row.qty_available ?? 0) - (row.qty_reserved ?? 0)) * 100) / 100
    : 0;

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (!fromMember) return setError("Choose the member sending the rice.");
    if (!toMember) return setError("Choose the member receiving the rice.");
    setSaving(true);
    try {
      const res = await save({
        data: {
          from_member_record_id: fromMember.id,
          to_member_record_id: toMember.id,
          product_id: productId,
          quantity: Number(quantity),
          note,
        },
      });
      toast.success(`Transfer ${res.ref_number} recorded and waiting for approval.`);
      setQuantity("");
      setNote("");
      setToMember(null);
      onSaved?.();
    } catch (err) {
      setError(err?.message || "The transfer could not be recorded.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="coop-card h-fit space-y-4 p-5">
      <h2 className="font-display text-lg font-semibold">Record a transfer</h2>

      <div className="space-y-1.5">
        <Label>From member</Label>
        <MemberPicker value={fromMember} onChange={setFromMember} placeholder="Search the sending member" />
      </div>

      <div className="space-y-1.5">
        <Label>To member</Label>
        <MemberPicker
          value={toMember}
          onChange={setToMember}
          excludeId={fromMember?.id}
          placeholder="Search the receiving member"
        />
      </div>

      <div className="space-y-1.5">
        <Label>Rice variety</Label>
        <Select value={productId} onValueChange={setProductId}>
          <SelectTrigger className="h-12">
            <SelectValue placeholder={fromMember ? "Choose from their inventory" : "Choose the sending member first"} />
          </SelectTrigger>
          <SelectContent>
            {stock.map((s) => (
              <SelectItem key={s.id} value={s.product_id}>
                {s.product_name} · {num((s.qty_available ?? 0) - (s.qty_reserved ?? 0))} available
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {row ? <p className="text-xs text-muted-foreground">{num(available)} sacks available to transfer</p> : null}
        {fromMember && !stock.length ? (
          <p className="text-xs text-muted-foreground">This member has no rice on hand.</p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <Label>Number of sacks</Label>
        <Input
          type="number"
          min="1"
          max={available || undefined}
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          required
        />
      </div>

      <div className="space-y-1.5">
        <Label>Note <span className="text-muted-foreground">(optional)</span></Label>
        <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="Why the rice is being passed on" />
      </div>

      {error ? <p className="text-sm font-medium text-destructive">{error}</p> : null}

      <Button type="submit" className="w-full" disabled={saving || !stock.length}>
        <ArrowLeftRight className="mr-2 h-4 w-4" />
        {saving ? "Recording…" : "Record transfer"}
      </Button>
      <p className="text-[11px] text-muted-foreground">
        The sacks are held from the sender until an officer approves the transfer.
      </p>
    </form>
  );
}