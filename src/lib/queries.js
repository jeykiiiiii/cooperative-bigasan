import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "./auth-middleware";
import { getSettings } from "./coop.server";

export const currentActor = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(({ context }) => context.actor);
export const getCoopBulletin = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ context }) => ({
    settings: await getSettings(context.db),
  }));

export const listRecords = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(
    z.object({
      entity: z.enum([
        "Member",
        "Announcement",
        "Notification",
        "CommissionPolicy",
        "CommissionPayout",
        "CommissionEarning",
        "InventoryTransaction",
        "RiceSale",
        "RiceDistribution",
        "RiceProduct",
        "RiceTransfer",
        "Remittance",
        "MemberInventory",
        "DistributionPayment",
        "AuditLog",
        "CooperativeSettings",
      ]),
      id: z.string().optional(),
      query: z
        .record(z.string(), z.union([z.string(), z.boolean(), z.number()]))
        .default({}),
      sort: z
        .string()
        .regex(/^-?\w+$/)
        .default("-created_date"),
      limit: z.number().int().min(1).max(2000).default(200),
    }),
  )
  .handler(
    async ({
      context: { db, actor },
      data: { entity, id, query, sort, limit },
    }) => {
      const officer = actor.position !== "member";
      const table = db.entities[entity];
      if (
        entity === "Notification" ||
        (!officer && entity === "RiceTransfer")
      ) {
        const rows = await table.filter(query, { sort });
        return rows
          .filter(
            (row) =>
              (!id || row.id === id) &&
              (entity === "Notification"
                ? row.recipient_email === actor.email ||
                  (officer && row.recipient_email === "officers")
                : [row.from_member_email, row.to_member_email].includes(
                    actor.email,
                  )),
          )
          .slice(0, limit);
      }
      if (!officer) {
        if (["AuditLog", "InventoryTransaction"].includes(entity)) return [];
        if (
          ![
            "Announcement",
            "RiceProduct",
            "CommissionPolicy",
            "CooperativeSettings",
          ].includes(entity)
        ) {
          query.member_id = actor.member.member_id;
        }
      }
      if (id) {
        const row = await table.get(id);
        return row &&
          Object.entries(query).every(([key, value]) => row[key] === value)
          ? [row]
          : [];
      }
      return table.filter(query, { sort, limit });
    },
  );

export const transferRecipients = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ context: { db, actor } }) =>
    (await db.entities.Member.filter({ status: "active" }))
      .filter((m) => m.id !== actor.member.id)
      .map(({ id, member_id, full_name }) => ({ id, member_id, full_name })),
  );
