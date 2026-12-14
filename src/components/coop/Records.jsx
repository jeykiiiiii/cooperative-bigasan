import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useActor } from "@/lib/useActor";
import { useList } from "@/lib/useList";
import {
  transferRecipients,
  listRecords,
  getCoopBulletin,
} from "@/lib/queries";
import {
  createTransfer,
  respondTransfer,
  recordRemittance,
  verifyRemittance,
  recordDelivery,
  distributeRice,
  postAnnouncement,
} from "@/lib/actions";
import { can } from "@/lib/permissions";
import MemberFormDialog from "./MemberFormDialog";
import TransferRecordForm from "./TransferRecordForm";
import PassbookView from "./PassbookView";
import QrCard from "./QrCard";
import ScanCamera from "./ScanCamera";
import ReceiptDocument from "./ReceiptDocument";
import { toast } from "sonner";

function Receipt({ type, id }) {
  const entity = {
    sale: "RiceSale",
    distribution: "RiceDistribution",
    transfer: "RiceTransfer",
    remittance: "Remittance",
    payout: "CommissionPayout",
    adjustment: "InventoryTransaction",
  }[type];
  const { data, isLoading } = useQuery({
    queryKey: ["receipt", type, id],
    queryFn: () => listRecords({ data: { entity, id } }),
  });
  const settings = useQuery({
    queryKey: ["bulletin"],
    queryFn: () => getCoopBulletin(),
  });
  return isLoading ? (
    "Loading…"
  ) : data?.[0] ? (
    <ReceiptDocument
      type={type}
      record={data[0]}
      settings={settings.data?.settings}
    />
  ) : (
    "Receipt unavailable"
  );
}

export default function Records({ entity, title, params }) {
  const { member } = useActor();
  if (entity === "Receipt") return <Receipt {...params} />;
  if (entity === "QR") return <QrCard member={member} />;
  if (entity === "Passbook")
    return <PassbookView memberId={member.member_id} />;
  if (entity === "Scan")
    return (
      <ScanCamera
        onCode={async (code) => {
          const [row] = await listRecords({
            data: { entity: "Member", query: { qr_token: code } },
          });
          if (row) location.assign("/members/" + row.id);
          else toast.error("Unknown member");
        }}
      />
    );
  return <RecordList entity={entity} title={title} />;
}

function RecordList({ entity, title }) {
  const { position, member } = useActor();
  const { rows, isLoading } = useList(entity);
  const [open, setOpen] = useState(false);
  const cache = useQueryClient();
  const refresh = () => cache.invalidateQueries();
  const respond = useMutation({
    mutationFn: ({ action, id }) =>
      action === "verify"
        ? verifyRemittance({ data: { id } })
        : respondTransfer({ data: { id, action } }),
    onSuccess: refresh,
    onError: (e) => toast.error(e.message),
  });
  const module = {
    Remittance: "collections",
    Member: "members",
    RiceProduct: "inventory",
    RiceDistribution: "distribution",
    Announcement: "announcements",
  }[entity];
  const manage = module && can(position, module, "manage");
  return (
    <section className="space-y-4">
      <h1 className="text-3xl capitalize">{title}</h1>
      {manage && entity === "Member" && (
        <>
          <button
            className="coop-tab coop-tab-active"
            onClick={() => setOpen(true)}
          >
            Register member
          </button>
          <MemberFormDialog
            open={open}
            onOpenChange={setOpen}
            onSaved={refresh}
          />
        </>
      )}
      {manage && entity !== "Member" && <Entry entity={entity} />}
      {entity === "RiceTransfer" && position === "member" && (
        <Entry entity={entity} />
      )}
      {entity === "RiceTransfer" &&
        position !== "member" &&
        can(position, "transfers", "manage") && (
          <TransferRecordForm onSaved={refresh} />
        )}
      {isLoading
        ? "Loading…"
        : !rows.length
          ? "No records yet."
          : rows.map((r) => (
              <article className="coop-card p-5" key={r.id}>
                {entity === "Member" ? (
                  <a href={"/members/" + r.id}>
                    {r.full_name} · {r.member_id}
                  </a>
                ) : (
                  <>
                    <h2>{r.title || r.name || r.ref_number}</h2>
                    <p>{r.body || r.member_name || r.product_name}</p>
                    <div className="flex flex-wrap gap-4 text-sm">
                      {Object.entries(r)
                        .filter(
                          ([k, v]) =>
                            v != null &&
                            [
                              "quantity",
                              "stock_sacks",
                              "price_per_sack",
                              "amount",
                              "total_amount",
                              "status",
                              "sale_date",
                              "from_member_name",
                              "to_member_name",
                              "balance",
                            ].includes(k),
                        )
                        .map(([k, v]) => (
                          <span key={k}>
                            {k.replaceAll("_", " ")} · {v}
                          </span>
                        ))}
                    </div>
                  </>
                )}
                {entity === "Remittance" &&
                  manage &&
                  r.status === "recorded" && (
                    <button
                      disabled={respond.isPending}
                      onClick={() =>
                        respond.mutate({ id: r.id, action: "verify" })
                      }
                    >
                      Verify payment
                    </button>
                  )}
                {entity === "RiceTransfer" &&
                  r.status === "pending" &&
                  (member.member_id === r.to_member_id
                    ? ["confirm", "reject"]
                    : member.member_id === r.from_member_id
                      ? ["cancel"]
                      : []
                  ).map((action) => (
                    <button
                      className="coop-tab"
                      key={action}
                      disabled={respond.isPending}
                      onClick={() => respond.mutate({ id: r.id, action })}
                    >
                      {action}
                    </button>
                  ))}
              </article>
            ))}
    </section>
  );
}
function Entry({ entity }) {
  const { rows: products } = useList("RiceProduct");
  const { rows: members } = useList("Member", { status: "active" });
  const cache = useQueryClient();
  const [product, setProduct] = useState("");
  const transfer = entity === "RiceTransfer";
  const payment = entity === "Remittance";
  const recipients = useQuery({
    queryKey: ["recipients"],
    queryFn: () => transferRecipients(),
    enabled: transfer,
  });
  const delivery = entity === "RiceProduct";
  const announcement = entity === "Announcement";
  const mutation = useMutation({
    mutationFn: (data) =>
      (transfer
        ? createTransfer
        : payment
          ? recordRemittance
          : delivery
            ? recordDelivery
            : announcement
              ? postAnnouncement
              : distributeRice)({ data }),
    onSuccess: () => {
      cache.invalidateQueries();
      toast.success("Saved");
    },
    onError: (e) => toast.error(e.message),
  });
  return (
    <form
      className="coop-card grid gap-3 p-5"
      onSubmit={(e) => {
        e.preventDefault();
        const data = Object.fromEntries(new FormData(e.target));
        if (delivery && !product)
          mutation.mutate({ new_product: data, quantity: data.quantity });
        else mutation.mutate(data);
      }}
    >
      {!announcement && !payment && (
        <select
          className="coop-input"
          name="product_id"
          value={product}
          onChange={(e) => setProduct(e.target.value)}
          required={!delivery}
        >
          <option value="">
            {delivery ? "New rice product" : "Select product"}
          </option>
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      )}
      {transfer && (
        <select className="coop-input" required name="to_member_record_id">
          <option value="">Recipient</option>
          {recipients.data?.map((m) => (
            <option key={m.id} value={m.id}>
              {m.full_name} · {m.member_id}
            </option>
          ))}
        </select>
      )}
      {payment && (
        <select className="coop-input" name="method">
          {["cash", "gcash", "bank", "other"].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      )}
      {(payment || entity === "RiceDistribution") && (
        <select className="coop-input" name="member_record_id" required>
          <option value="">Select member</option>
          {members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.full_name}
            </option>
          ))}
        </select>
      )}
      {(transfer
        ? ["quantity"]
        : payment
          ? ["amount"]
          : announcement
            ? ["title", "body"]
            : delivery
              ? product
                ? ["quantity"]
                : ["name", "sack_weight_kg", "price_per_sack", "quantity"]
              : ["quantity", "price_per_sack", "amount_paid"]
      ).map((key) => (
        <input
          key={key}
          required
          className="coop-input"
          name={key}
          placeholder={key.replaceAll("_", " ")}
        />
      ))}
      <button
        disabled={mutation.isPending}
        className="coop-tab coop-tab-active"
      >
        {transfer
          ? "Request transfer"
          : payment
            ? "Record payment"
            : delivery
              ? "Receive delivery"
              : announcement
                ? "Post announcement"
                : "Distribute rice"}
      </button>
    </form>
  );
}
