import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ReceiptText } from "lucide-react";
import { useActor } from "@/lib/useActor";
import PageHeader from "@/components/coop/PageHeader";
import EmptyState from "@/components/coop/EmptyState";
import MemberPicker from "@/components/coop/MemberPicker";
import SaleEntryForm from "@/components/coop/SaleEntryForm";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/_authed/sales-entry")({
  component: SalesEntryPage,
});

function SalesEntryPage() {
  const { isOfficer, member } = useActor();
  const [picked, setPicked] = useState(null);

  return (
    <div className="mx-auto max-w-[760px] space-y-5">
      <PageHeader
        title="Record a sale"
        subtitle="Log every sale of rice so proceeds, remittances and commissions stay accurate."
      />

      {isOfficer ? (
        <div className="coop-card space-y-1.5 p-5">
          <Label>Member selling the rice</Label>
          <MemberPicker value={picked} onChange={setPicked} placeholder="Search a member" />
          <p className="text-xs text-muted-foreground">
            The sale is recorded in this member's name and their rice stock is reduced.
          </p>
        </div>
      ) : null}

      {isOfficer && !picked ? (
        <div className="coop-card">
          <EmptyState
            icon={ReceiptText}
            title="Choose a member first"
            hint="Search the member above, then record the sacks they sold."
          />
        </div>
      ) : null}

      {isOfficer && picked ? (
        <SaleEntryForm key={picked.id} member={picked} officer />
      ) : null}

      {!isOfficer && member ? <SaleEntryForm member={member} /> : null}

      {!isOfficer && !member ? (
        <div className="coop-card">
          <EmptyState
            icon={ReceiptText}
            title="Your account is not linked to a member yet"
            hint="Ask an officer to register you as a cooperative member."
          />
        </div>
      ) : null}
    </div>
  );
}