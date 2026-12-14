
import { listRecords } from "@/lib/queries";

import { useState } from "react";
import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";

import { ArrowLeft, Pencil, QrCode, PackageCheck, Banknote, Phone, MapPin, CalendarDays } from "lucide-react";
import { useActor } from "@/lib/useActor";
import { can } from "@/lib/permissions";
import { useT } from "@/lib/i18n";
import { dateOnly } from "@/lib/format";
import PageHeader from "@/components/coop/PageHeader";
import StatusBadge from "@/components/coop/StatusBadge";
import PassbookView from "@/components/coop/PassbookView";
import MemberFormDialog from "@/components/coop/MemberFormDialog";
import QrCard from "@/components/coop/QrCard";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authed/members_/$memberId")({
  component: MemberProfilePage,
});

function MemberProfilePage() {
  const { memberId } = useParams({ from: "/_authed/members_/$memberId" });
  const { t } = useT();
  const { position } = useActor();
  const canManage = can(position, "members", "manage");
  const [editOpen, setEditOpen] = useState(false);

  const { data: member, isLoading, refetch } = useQuery({
    queryKey: ["member", memberId],
    queryFn: () => listRecords({data:{entity:"Member",id:memberId}}).then(rows=>rows[0]),
  });

  if (isLoading) return <p className="p-6 text-sm text-muted-foreground">{t("common.loading")}</p>;
  if (!member) return <p className="p-6 text-sm text-muted-foreground">Member not found.</p>;

  return (
    <div className="mx-auto max-w-[1180px] space-y-5">
      <Link to="/members" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> {t("common.back")}
      </Link>

      <PageHeader
        title={member.full_name}
        subtitle={`${member.member_id} · ${t(`role.${member.position || "member"}`)}`}
        actions={
          <>
            <StatusBadge status={member.status} />
            <Button variant="outline" onClick={() => setEditOpen(true)} disabled={!canManage}>
              <Pencil className="mr-2 h-4 w-4" /> Edit
            </Button>
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-4">
        <div className="coop-card p-5 lg:col-span-3">
          <h2 className="font-display text-base font-semibold">Member details</h2>
          <dl className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <dt className="coop-label">Contact number</dt>
              <dd className="mt-1 flex items-center gap-1.5 text-sm">
                <Phone className="h-3.5 w-3.5 text-muted-foreground" /> {member.contact_number || "—"}
              </dd>
            </div>
            <div>
              <dt className="coop-label">Address</dt>
              <dd className="mt-1 flex items-start gap-1.5 text-sm">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" /> {member.address || "—"}
              </dd>
            </div>
            <div>
              <dt className="coop-label">Date registered</dt>
              <dd className="mt-1 flex items-center gap-1.5 text-sm">
                <CalendarDays className="h-3.5 w-3.5 text-muted-foreground" /> {dateOnly(member.date_registered)}
              </dd>
            </div>
            <div>
              <dt className="coop-label">Login email</dt>
              <dd className="mt-1 truncate text-sm">{member.user_email || "—"}</dd>
            </div>
          </dl>

          <div className="mt-5 flex flex-wrap gap-2 border-t border-border pt-4">
            <Button asChild variant="outline" size="sm">
              <Link to="/rice-distribution"><PackageCheck className="mr-2 h-4 w-4" /> Distribute rice</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link to="/remittance-tracking"><Banknote className="mr-2 h-4 w-4" /> Record collection</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link to="/receipts"><QrCode className="mr-2 h-4 w-4" /> Receipts</Link>
            </Button>
          </div>
        </div>

        <div className="lg:col-span-1">
          <QrCard member={member} />
        </div>
      </div>

      <div>
        <h2 className="mb-3 font-display text-lg font-semibold">{t("nav.myPassbook")}</h2>
        <PassbookView memberId={member.member_id} />
      </div>

      <MemberFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        member={member}
        onSaved={() => refetch()}
      />
    </div>
  );
}