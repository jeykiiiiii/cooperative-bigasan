import { supabase } from "@/api/supabase";


import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Settings as SettingsIcon, Languages, User } from "lucide-react";

import { getCoopBulletin } from "@/lib/queries";
import { saveSettings } from "@/lib/actions";
import { useActor } from "@/lib/useActor";
import { can } from "@/lib/permissions";
import { useT, LANGUAGES } from "@/lib/i18n";
import PageHeader from "@/components/coop/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";

export const Route = createFileRoute("/_authed/settings")({
  component: SettingsPage,
});

function SettingsPage() {
  const { t, lang, setLang } = useT();
  const { user, member, position } = useActor();
  const canManage = can(position, "settings", "manage");
  const bulletin = useServerFn(getCoopBulletin);
  const save = useServerFn(saveSettings);

  const { data, refetch } = useQuery({ queryKey: ["bulletin"], queryFn: () => bulletin() });
  const settings = data?.settings;

  const [form, setForm] = useState({
    coop_name: "",
    address: "",
    contact_number: "",
    receipt_footer: "",
    allow_commission_deduction: false,
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!settings) return;
    setForm({
      coop_name: settings.coop_name ?? "",
      address: settings.address ?? "",
      contact_number: settings.contact_number ?? "",
      receipt_footer: settings.receipt_footer ?? "",
      allow_commission_deduction: !!settings.allow_commission_deduction,
    });
  }, [settings]);

  const changeLanguage = async (code) => {
    setLang(code);
    try {
      const {error}=await supabase().auth.updateUser({data:{language:code}}); if(error) throw error;
    } catch {
      /* the device keeps the choice even if the account update fails */
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await save({ data: { ...form, id: settings?.id, default_language: lang } });
      toast.success("Cooperative settings saved.");
      refetch();
    } catch (err) {
      toast.error(err?.message || "The settings could not be saved.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-[820px] space-y-5">
      <PageHeader title={t("nav.settings")} subtitle="Your account and the cooperative's details." />

      <section className="coop-card p-5">
        <div className="flex items-center gap-2">
          <User className="h-4 w-4 text-primary" />
          <h2 className="font-display text-lg font-semibold">My account</h2>
        </div>
        <dl className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="coop-label">Name</dt>
            <dd className="mt-1 text-sm font-medium">{member?.full_name || user?.full_name || "—"}</dd>
          </div>
          <div>
            <dt className="coop-label">Email</dt>
            <dd className="mt-1 text-sm">{user?.email}</dd>
          </div>
          <div>
            <dt className="coop-label">Role</dt>
            <dd className="mt-1 text-sm">{t(`role.${position}`)}</dd>
          </div>
          <div>
            <dt className="coop-label">Member ID</dt>
            <dd className="mt-1 text-sm">{member?.member_id || "—"}</dd>
          </div>
        </dl>
      </section>

      <section className="coop-card p-5">
        <div className="flex items-center gap-2">
          <Languages className="h-4 w-4 text-primary" />
          <h2 className="font-display text-lg font-semibold">{t("lang.label")}</h2>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">Choose the language you want to use in the app.</p>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {LANGUAGES.map((l) => (
            <button
              key={l.code}
              type="button"
              onClick={() => changeLanguage(l.code)}
              className={`rounded-xl border px-4 py-3 text-left text-sm font-medium transition-colors ${
                lang === l.code ? "border-primary bg-primary text-primary-foreground" : "border-border bg-white hover:bg-secondary"
              }`}
            >
              {l.label}
            </button>
          ))}
        </div>
      </section>

      {canManage ? (
        <form onSubmit={submit} className="coop-card space-y-4 p-5">
          <div className="flex items-center gap-2">
            <SettingsIcon className="h-4 w-4 text-primary" />
            <h2 className="font-display text-lg font-semibold">Cooperative details</h2>
          </div>
          <p className="text-sm text-muted-foreground">These appear on every receipt and statement.</p>

          <div className="space-y-1.5">
            <Label>Cooperative name</Label>
            <Input value={form.coop_name} onChange={(e) => setForm((f) => ({ ...f, coop_name: e.target.value }))} required placeholder="Bigasan ng Bayan Cooperative" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Address</Label>
              <Input value={form.address} onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))} placeholder="Barangay San Isidro" />
            </div>
            <div className="space-y-1.5">
              <Label>Contact number</Label>
              <Input value={form.contact_number} onChange={(e) => setForm((f) => ({ ...f, contact_number: e.target.value }))} placeholder="0917 000 0000" />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Receipt footer</Label>
            <Textarea value={form.receipt_footer} onChange={(e) => setForm((f) => ({ ...f, receipt_footer: e.target.value }))} rows={2} placeholder="This document is computer generated." />
          </div>
          <div className="flex items-start justify-between gap-4 rounded-xl bg-background px-4 py-3">
            <div>
              <p className="text-sm font-medium">Deduct commission from remittance</p>
              <p className="text-xs text-muted-foreground">
                Leave off unless the cooperative agreed to it. Members then remit the full sales proceeds.
              </p>
            </div>
            <Switch
              checked={form.allow_commission_deduction}
              onCheckedChange={(v) => setForm((f) => ({ ...f, allow_commission_deduction: v }))}
            />
          </div>
          <Button type="submit" disabled={saving}>{saving ? "Saving…" : t("common.save")}</Button>
        </form>
      ) : null}
    </div>
  );
}