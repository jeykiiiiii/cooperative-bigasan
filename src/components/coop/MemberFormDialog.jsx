import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { saveMember } from "@/lib/actions";
import { POSITIONS } from "@/lib/permissions";
import { useT } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";

const BLANK = {
  full_name: "",
  user_email: "",
  contact_number: "",
  address: "",
  date_of_birth: "",
  position: "member",
  status: "active",
  notes: "",
};

export default function MemberFormDialog({ open, onOpenChange, member, onSaved }) {
  const { t } = useT();
  const save = useServerFn(saveMember);
  const [form, setForm] = useState(BLANK);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setError("");
    setForm(
      member
        ? {
            full_name: member.full_name ?? "",
            user_email: member.user_email ?? "",
            contact_number: member.contact_number ?? "",
            address: member.address ?? "",
            date_of_birth: member.date_of_birth ?? "",
            position: member.position ?? "member",
            status: member.status ?? "active",
            notes: member.notes ?? "",
          }
        : BLANK
    );
  }, [open, member]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e?.target ? e.target.value : e }));

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (!form.full_name.trim() || !form.user_email.trim()) {
      setError("Full name and login email are required.");
      return;
    }
    setSaving(true);
    try {
      const res = await save({ data: { ...form, id: member?.id } });
      toast.success(member ? "Member details saved." : `Member registered as ${res.member.member_id}.`);
      if (res.warning) toast.warning(res.warning);
      onOpenChange(false);
      onSaved?.();
    } catch (err) {
      setError(err?.message || "The member could not be saved.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display">{member ? "Edit member" : "Register a new member"}</DialogTitle>
          <DialogDescription>
            {member
              ? "Update the member's details. Their member ID and QR code stay the same."
              : "A member ID and QR code are created automatically. Their login email receives an invitation."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="full_name">Full name</Label>
            <Input id="full_name" value={form.full_name} onChange={set("full_name")} placeholder="Juan Dela Cruz" required />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="user_email">Login email</Label>
            <Input id="user_email" type="email" value={form.user_email} onChange={set("user_email")} placeholder="juan@email.com" required />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="contact_number">Contact number</Label>
              <Input id="contact_number" value={form.contact_number} onChange={set("contact_number")} placeholder="0917 000 0000" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="date_of_birth">Date of birth</Label>
              <Input id="date_of_birth" type="date" value={form.date_of_birth} onChange={set("date_of_birth")} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="address">Address</Label>
            <Textarea id="address" value={form.address} onChange={set("address")} rows={2} placeholder="Purok 2, Barangay San Isidro" />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Role in the cooperative</Label>
              <Select value={form.position} onValueChange={(v) => setForm((f) => ({ ...f, position: v }))}>
                <SelectTrigger className="h-11"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {POSITIONS.map((p) => (
                    <SelectItem key={p} value={p}>{t(`role.${p}`)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Membership status</Label>
              <Select value={form.status} onValueChange={(v) => setForm((f) => ({ ...f, status: v }))}>
                <SelectTrigger className="h-11"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">{t("status.active")}</SelectItem>
                  <SelectItem value="inactive">{t("status.inactive")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {form.position !== "member" ? (
            <p className="rounded-lg bg-secondary px-3 py-2 text-xs text-primary">
              Officers can see and manage cooperative-wide records. Only give this to trusted officers.
            </p>
          ) : null}

          {error ? <p className="text-sm font-medium text-destructive">{error}</p> : null}

          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving…" : member ? t("common.save") : "Register member"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}