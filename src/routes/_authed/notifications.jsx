import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Bell, CheckCheck } from "lucide-react";
import { markNotificationsRead } from "@/lib/actions";
import { useActor } from "@/lib/useActor";
import { useT } from "@/lib/i18n";
import { useList } from "@/lib/useList";
import { dateTime } from "@/lib/format";
import PageHeader from "@/components/coop/PageHeader";
import EmptyState from "@/components/coop/EmptyState";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authed/notifications")({
  component: NotificationsPage,
});

function NotificationsPage() {
  const { t } = useT();
  const { user, isOfficer } = useActor();
  const email = user?.email ?? "";
  const markRead = useServerFn(markNotificationsRead);
  const { rows, refetch } = useList("Notification", {}, { sort: "-created_date", limit: 200 });
  const [busy, setBusy] = useState(false);

  const mine = useMemo(
    () => rows.filter((n) => n.recipient_email === email || (isOfficer && n.recipient_email === "officers")),
    [rows, email, isOfficer]
  );
  const unread = mine.filter((n) => !n.read);

  const markAll = async () => {
    setBusy(true);
    try {
      await markRead({ data: { ids: unread.map((n) => n.id) } });
      refetch();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-[900px] space-y-5">
      <PageHeader
        title={t("nav.notifications")}
        subtitle={unread.length ? `${unread.length} unread notification${unread.length === 1 ? "" : "s"}` : "You are all caught up."}
        actions={
          unread.length ? (
            <Button variant="outline" onClick={markAll} disabled={busy}>
              <CheckCheck className="mr-2 h-4 w-4" /> Mark all read
            </Button>
          ) : null
        }
      />

      {mine.length ? (
        <div className="space-y-2">
          {mine.map((n) => (
            <Link
              key={n.id}
              to={n.link || "/"}
              className={`coop-card flex items-start gap-3 p-4 transition-colors hover:border-primary/30 ${n.read ? "" : "border-primary/25 bg-secondary/30"}`}
            >
              <span className={`mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl ${n.read ? "bg-muted text-muted-foreground" : "bg-secondary text-primary"}`}>
                <Bell className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-foreground">{n.title}</span>
                <span className="mt-0.5 block text-sm text-muted-foreground">{n.message}</span>
                <span className="mt-1 block text-[11px] text-muted-foreground">{dateTime(n.created_date)}</span>
              </span>
              {!n.read ? <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-primary" /> : null}
            </Link>
          ))}
        </div>
      ) : (
        <div className="coop-card">
          <EmptyState icon={Bell} title="No notifications yet" hint="Rice deliveries, transfers, remittances and announcements appear here." />
        </div>
      )}
    </div>
  );
}