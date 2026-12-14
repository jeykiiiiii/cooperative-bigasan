import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import {
  allocateRemittance,
  applyMemberStock,
  availableOf,
  changeReserved,
  httpError,
  logAudit,
  makeRef,
  memberStockRow,
  notify,
  notifyOfficers,
  pageItems,
  requireMemberRecord,
  requireModule,
  resolveCommission,
  round2,
  todayManila,
} from "@/lib/coop.server";

const POSITIONS = [
  "president",
  "vice_president",
  "treasurer",
  "secretary",
  "inventory_officer",
  "member",
];
const emailish = z.string().trim().email().max(160);

async function memberById(sdk, memberId) {
  const rows = pageItems(
    await sdk.entities.Member.filter({ member_id: memberId }),
  );
  const member = rows[0];
  if (!member) throw httpError("Member not found.", 404);
  return member;
}

async function memberByRecordId(sdk, recordId) {
  const member = await sdk.entities.Member.get(recordId).catch(() => null);
  if (!member) throw httpError("Member not found.", 404);
  return member;
}

/* ------------------------------------------------------------------ members */

export const saveMember = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(
    z.object({
      id: z.string().optional(),
      full_name: z.string().min(2).max(120),
      contact_number: z.string().max(40).optional(),
      address: z.string().max(300).optional(),
      date_of_birth: z.string().max(20).optional(),
      status: z.enum(["active", "inactive"]).optional(),
      position: z.enum(POSITIONS).optional(),
      user_email: emailish,
      notes: z.string().max(500).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const { db: sdk, actor } = context;
    requireModule(actor, "members");

    const position = data.position ?? "member";
    if (
      actor.position !== "president" &&
      (position !== "member" ||
        (data.id &&
          (await memberByRecordId(sdk, data.id)).position !== "member"))
    )
      throw httpError("Only the president can manage officer accounts.", 403);
    const payload = {
      full_name: data.full_name.trim(),
      contact_number: data.contact_number ?? "",
      address: data.address ?? "",
      date_of_birth: data.date_of_birth || null,
      status: data.status ?? "active",
      position,
      user_email: data.user_email.trim().toLowerCase(),
      notes: data.notes ?? "",
    };

    let member;
    if (data.id) {
      member = await sdk.entities.Member.update(data.id, payload);
      await logAudit(sdk, actor, {
        action: "update_member",
        entity_type: "Member",
        ref_number: member.member_id,
        details: `Updated member ${member.full_name}`,
      });
    } else {
      const count = await sdk.entities.Member.count();
      const memberId = `CB-${String(count + 1).padStart(4, "0")}`;
      member = await sdk.entities.Member.create({
        ...payload,
        member_id: memberId,
        date_registered: todayManila(),
        qr_token: crypto.randomUUID(),
      });
      await logAudit(sdk, actor, {
        action: "register_member",
        entity_type: "Member",
        ref_number: member.member_id,
        details: `Registered member ${member.full_name}`,
      });
      await notifyOfficers(sdk, {
        title: "New member registered",
        message: `${member.full_name} (${member.member_id}) was registered.`,
        kind: "system",
        link: "/members",
      });
    }

    return {
      member,
      invited: false,
      warning: data.id
        ? ""
        : "Ask the member to register with their linked email.",
    };
  });

/* ---------------------------------------------------------------- inventory */

export const recordDelivery = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(
    z.object({
      product_id: z.string().optional(),
      new_product: z
        .object({
          name: z.string().min(2).max(120),
          variety: z.string().max(80).optional(),
          sack_weight_kg: z.coerce.number().min(1).max(200),
          price_per_sack: z.coerce.number().min(0),
          low_stock_level: z.coerce.number().min(0).optional(),
        })
        .optional(),
      quantity: z.coerce.number().positive().max(100000),
      supplier: z.string().max(120).optional(),
      batch_number: z.string().max(60).optional(),
      remarks: z.string().max(300).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const { db: sdk, actor } = context;
    requireModule(actor, "inventory");

    let product = null;
    if (data.product_id) {
      product = await sdk.entities.RiceProduct.get(data.product_id).catch(
        () => null,
      );
      if (!product) throw httpError("Rice variety not found.", 404);
    } else if (data.new_product) {
      product = await sdk.entities.RiceProduct.create({
        name: data.new_product.name.trim(),
        variety: data.new_product.variety ?? "",
        sack_weight_kg: data.new_product.sack_weight_kg,
        price_per_sack: data.new_product.price_per_sack,
        low_stock_level: data.new_product.low_stock_level ?? 20,
        supplier: data.supplier ?? "",
        stock_sacks: 0,
        status: "active",
      });
    } else {
      throw httpError("Choose a rice variety or add a new one.", 400);
    }

    const previous = round2(product.stock_sacks ?? 0);
    const next = round2(previous + data.quantity);
    await sdk.entities.RiceProduct.update(product.id, {
      stock_sacks: next,
      supplier: data.supplier ?? product.supplier ?? "",
    });

    const ref = makeRef("IN");
    await sdk.entities.InventoryTransaction.create({
      ref_number: ref,
      type: "delivery",
      product_id: product.id,
      product_name: product.name,
      quantity: round2(data.quantity),
      previous_stock: previous,
      new_stock: next,
      supplier: data.supplier ?? "",
      batch_number: data.batch_number ?? "",
      remarks: data.remarks ?? "",
      performed_by: actor.member?.full_name || actor.email,
    });
    await logAudit(sdk, actor, {
      action: "record_delivery",
      entity_type: "InventoryTransaction",
      ref_number: ref,
      details: `${data.quantity} sacks of ${product.name} received`,
      before_value: String(previous),
      after_value: String(next),
    });

    return { ref_number: ref, product, previous, next };
  });

export const adjustStock = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(
    z.object({
      product_id: z.string(),
      type: z.enum(["adjustment", "damage"]),
      direction: z.enum(["add", "remove"]),
      quantity: z.coerce.number().positive().max(100000),
      remarks: z.string().min(3).max(300),
    }),
  )
  .handler(async ({ data, context }) => {
    const { db: sdk, actor } = context;
    requireModule(actor, "inventory");

    const product = await sdk.entities.RiceProduct.get(data.product_id).catch(
      () => null,
    );
    if (!product) throw httpError("Rice variety not found.", 404);

    const previous = round2(product.stock_sacks ?? 0);
    const next = round2(
      previous + (data.direction === "add" ? data.quantity : -data.quantity),
    );
    if (next < 0)
      throw httpError("This adjustment would make the stock negative.", 400);

    await sdk.entities.RiceProduct.update(product.id, { stock_sacks: next });
    const ref = makeRef("ADJ");
    await sdk.entities.InventoryTransaction.create({
      ref_number: ref,
      type: data.type,
      product_id: product.id,
      product_name: product.name,
      quantity: round2(data.quantity),
      previous_stock: previous,
      new_stock: next,
      remarks: data.remarks,
      performed_by: actor.member?.full_name || actor.email,
    });
    await logAudit(sdk, actor, {
      action: "stock_adjustment",
      entity_type: "InventoryTransaction",
      ref_number: ref,
      details: `${data.type} of ${data.quantity} sacks — ${product.name}`,
      before_value: String(previous),
      after_value: String(next),
      remarks: data.remarks,
    });

    return { ref_number: ref, previous, next };
  });

/* ------------------------------------------------------------- distribution */

export const distributeRice = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(
    z.object({
      member_record_id: z.string(),
      product_id: z.string(),
      quantity: z.coerce.number().positive().max(100000),
      price_per_sack: z.coerce.number().min(0),
      amount_paid: z.coerce.number().min(0).optional(),
      remarks: z.string().max(300).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const { db: sdk, actor } = context;
    requireModule(actor, "distribution");

    const member = await memberByRecordId(sdk, data.member_record_id);
    if (member.status !== "active")
      throw httpError("This membership is not active.", 400);
    const product = await sdk.entities.RiceProduct.get(data.product_id).catch(
      () => null,
    );
    if (!product) throw httpError("Rice variety not found.", 404);

    const previous = round2(product.stock_sacks ?? 0);
    const qty = round2(data.quantity);
    if (previous < qty) {
      throw httpError(
        `Only ${previous} sacks of ${product.name} are available in the warehouse.`,
        400,
      );
    }

    const next = round2(previous - qty);
    await sdk.entities.RiceProduct.update(product.id, { stock_sacks: next });

    await applyMemberStock(sdk, { member, product, delta: qty });

    const total = round2(qty * data.price_per_sack);
    const paid = Math.min(round2(data.amount_paid ?? 0), total);
    const balance = round2(total - paid);
    const status = paid <= 0 ? "unpaid" : balance <= 0.009 ? "paid" : "partial";
    const ref = makeRef("D");

    const distribution = await sdk.entities.RiceDistribution.create({
      ref_number: ref,
      member_id: member.member_id,
      member_name: member.full_name,
      member_email: member.user_email,
      product_id: product.id,
      product_name: product.name,
      sack_weight_kg: product.sack_weight_kg ?? 0,
      quantity: qty,
      price_per_sack: round2(data.price_per_sack),
      total_amount: total,
      amount_paid: paid,
      balance,
      payment_status: status,
      remarks: data.remarks ?? "",
      distributed_by: actor.member?.full_name || actor.email,
      distribution_date: todayManila(),
    });

    await sdk.entities.InventoryTransaction.create({
      ref_number: ref,
      type: "distribution",
      product_id: product.id,
      product_name: product.name,
      quantity: qty,
      previous_stock: previous,
      new_stock: next,
      member_id: member.member_id,
      member_name: member.full_name,
      remarks: data.remarks ?? "",
      performed_by: actor.member?.full_name || actor.email,
    });

    if (paid > 0) {
      await sdk.entities.DistributionPayment.create({
        ref_number: makeRef("DP"),
        distribution_id: distribution.id,
        distribution_ref: ref,
        member_id: member.member_id,
        member_name: member.full_name,
        member_email: member.user_email,
        amount: paid,
        method: "cash",
        payment_date: todayManila(),
        received_by: actor.member?.full_name || actor.email,
        remarks: "Paid at distribution",
      });
    }

    await logAudit(sdk, actor, {
      action: "rice_distribution",
      entity_type: "RiceDistribution",
      ref_number: ref,
      details: `${qty} sacks of ${product.name} to ${member.full_name}`,
      amount: total,
      before_value: String(previous),
      after_value: String(next),
    });
    await notify(sdk, member.user_email, {
      title: "Rice delivered to you",
      message: `${qty} sacks of ${product.name} were added to your inventory. Reference ${ref}.`,
      kind: "distribution",
      link: "/my-inventory",
    });

    return { distribution, ref_number: ref, warehouse_stock: next };
  });

export const recordDistributionPayment = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(
    z.object({
      distribution_id: z.string(),
      amount: z.coerce.number().positive(),
      method: z.enum(["cash", "gcash", "bank", "other"]),
      remarks: z.string().max(300).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const { db: sdk, actor } = context;
    requireModule(actor, "collections");

    const dist = await sdk.entities.RiceDistribution.get(
      data.distribution_id,
    ).catch(() => null);
    if (!dist) throw httpError("Distribution record not found.", 404);
    const balance = round2(dist.balance ?? 0);
    if (balance <= 0)
      throw httpError("This distribution is already fully paid.", 400);
    if (data.amount > balance + 0.009)
      throw httpError(`The remaining balance is only ₱${balance}.`, 400);

    const paid = round2((dist.amount_paid ?? 0) + data.amount);
    const nextBalance = round2((dist.total_amount ?? 0) - paid);
    await sdk.entities.RiceDistribution.update(dist.id, {
      amount_paid: paid,
      balance: nextBalance,
      payment_status: nextBalance <= 0.009 ? "paid" : "partial",
    });

    const ref = makeRef("DP");
    await sdk.entities.DistributionPayment.create({
      ref_number: ref,
      distribution_id: dist.id,
      distribution_ref: dist.ref_number,
      member_id: dist.member_id,
      member_name: dist.member_name,
      member_email: dist.member_email,
      amount: round2(data.amount),
      method: data.method,
      payment_date: todayManila(),
      received_by: actor.member?.full_name || actor.email,
      remarks: data.remarks ?? "",
    });

    await logAudit(sdk, actor, {
      action: "distribution_payment",
      entity_type: "DistributionPayment",
      ref_number: ref,
      details: `Payment for ${dist.ref_number}`,
      amount: data.amount,
      before_value: String(balance),
      after_value: String(nextBalance),
    });
    await notify(sdk, dist.member_email, {
      title: "Rice payment received",
      message: `₱${round2(data.amount).toLocaleString()} was recorded for ${dist.ref_number}. Remaining balance: ₱${nextBalance.toLocaleString()}.`,
      kind: "remittance",
      link: "/payments",
    });

    return { ref_number: ref, balance: nextBalance };
  });

/* -------------------------------------------------------------------- sales */

export const recordSale = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(
    z.object({
      member_record_id: z.string().optional(),
      product_id: z.string(),
      quantity: z.coerce.number().positive().max(100000),
      price_per_sack: z.coerce.number().min(0),
      customer_name: z.string().max(120).optional(),
      sale_date: z.string().max(20).optional(),
      remarks: z.string().max(300).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const { db: sdk, actor } = context;

    requireModule(actor, "sales");
    const member =
      data.member_record_id && actor.position !== "member"
        ? await memberByRecordId(sdk, data.member_record_id)
        : requireMemberRecord(actor);

    const product = await sdk.entities.RiceProduct.get(data.product_id).catch(
      () => null,
    );
    if (!product) throw httpError("Rice variety not found.", 404);

    const row = await memberStockRow(sdk, member.member_id, product.id);
    const available = availableOf(row);
    const qty = round2(data.quantity);
    if (available < qty) {
      throw httpError(
        `You only have ${available} sacks of ${product.name} available to sell.`,
        400,
      );
    }

    await applyMemberStock(sdk, { member, product, delta: -qty });

    const total = round2(qty * data.price_per_sack);
    const ref = makeRef("S");
    const commission = await resolveCommission(sdk, {
      memberId: member.member_id,
      productId: product.id,
      pricePerSack: round2(data.price_per_sack),
      quantity: qty,
    });

    const sale = await sdk.entities.RiceSale.create({
      ref_number: ref,
      member_id: member.member_id,
      member_name: member.full_name,
      member_email: member.user_email,
      product_id: product.id,
      product_name: product.name,
      sack_weight_kg: product.sack_weight_kg ?? 0,
      quantity: qty,
      price_per_sack: round2(data.price_per_sack),
      total_amount: total,
      customer_name: data.customer_name ?? "",
      sale_date: data.sale_date || todayManila(),
      remarks: data.remarks ?? "",
      remitted_amount: 0,
      balance: total,
      remittance_status: "not_remitted",
      commission_amount: commission.amount,
    });

    if (commission.amount > 0) {
      await sdk.entities.CommissionEarning.create({
        member_id: member.member_id,
        member_name: member.full_name,
        member_email: member.user_email,
        sale_id: sale.id,
        sale_ref: ref,
        product_id: product.id,
        product_name: product.name,
        quantity: qty,
        method: commission.method,
        rate_applied: commission.rate_applied,
        amount: commission.amount,
        status: "pending",
        earned_date: sale.sale_date,
      });
    }

    await logAudit(sdk, actor, {
      action: "record_sale",
      entity_type: "RiceSale",
      ref_number: ref,
      details: `${qty} sacks of ${product.name} sold by ${member.full_name}`,
      amount: total,
    });
    await notify(sdk, member.user_email, {
      title: "Sale recorded",
      message: `${qty} sacks sold for ₱${total.toLocaleString()}. Please remit this amount to the treasurer. Reference ${ref}.`,
      kind: "sale",
      link: "/passbook",
    });
    await notifyOfficers(sdk, {
      title: "New sale recorded",
      message: `${member.full_name} sold ${qty} sacks of ${product.name} (₱${total.toLocaleString()}).`,
      kind: "sale",
      link: "/sales",
    });

    return { sale, ref_number: ref, commission: commission.amount };
  });

/* ---------------------------------------------------------------- transfers */

export const createTransfer = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(
    z.object({
      to_member_record_id: z.string(),
      product_id: z.string(),
      quantity: z.coerce.number().positive().max(100000),
      note: z.string().max(300).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const { db: sdk, actor } = context;
    const sender = requireMemberRecord(actor);

    const receiver = await memberByRecordId(sdk, data.to_member_record_id);
    if (receiver.id === sender.id)
      throw httpError("Choose a different member.", 400);
    if (receiver.status !== "active")
      throw httpError("That member is not active.", 400);

    const product = await sdk.entities.RiceProduct.get(data.product_id).catch(
      () => null,
    );
    if (!product) throw httpError("Rice variety not found.", 404);

    const row = await memberStockRow(sdk, sender.member_id, product.id);
    const available = availableOf(row);
    const qty = round2(data.quantity);
    if (available < qty) {
      throw httpError(
        `You only have ${available} sacks of ${product.name} available to transfer.`,
        400,
      );
    }

    await changeReserved(sdk, {
      memberId: sender.member_id,
      productId: product.id,
      delta: qty,
    });

    const ref = makeRef("T");
    const transfer = await sdk.entities.RiceTransfer.create({
      ref_number: ref,
      from_member_id: sender.member_id,
      from_member_name: sender.full_name,
      from_member_email: sender.user_email,
      to_member_id: receiver.member_id,
      to_member_name: receiver.full_name,
      to_member_email: receiver.user_email,
      product_id: product.id,
      product_name: product.name,
      sack_weight_kg: product.sack_weight_kg ?? 0,
      quantity: qty,
      note: data.note ?? "",
      status: "pending",
    });

    await logAudit(sdk, actor, {
      action: "transfer_requested",
      entity_type: "RiceTransfer",
      ref_number: ref,
      details: `${qty} sacks of ${product.name} from ${sender.full_name} to ${receiver.full_name}`,
    });
    await notify(sdk, receiver.user_email, {
      title: "Rice transfer for you to confirm",
      message: `${sender.full_name} is transferring ${qty} sacks of ${product.name}. Confirm to receive it. Reference ${ref}.`,
      kind: "transfer",
      link: "/transfers",
    });

    return { transfer, ref_number: ref };
  });

export const respondTransfer = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(
    z.object({
      id: z.string(),
      action: z.enum(["confirm", "reject", "cancel"]),
    }),
  )
  .handler(async ({ data, context }) => {
    const { db: sdk, actor } = context;

    const transfer = await sdk.entities.RiceTransfer.get(data.id).catch(
      () => null,
    );
    if (!transfer) throw httpError("Transfer not found.", 404);
    if (transfer.status !== "pending")
      throw httpError("This transfer is already closed.", 400);

    const isReceiver = transfer.to_member_email === actor.email;
    const isSender = transfer.from_member_email === actor.email;
    const isAdmin = actor.position === "president";

    if (data.action === "confirm" && !isReceiver && !isAdmin) {
      throw httpError(
        "Only the receiving member can confirm this transfer.",
        403,
      );
    }
    if (data.action === "reject" && !isReceiver && !isAdmin) {
      throw httpError(
        "Only the receiving member can reject this transfer.",
        403,
      );
    }
    if (data.action === "cancel" && !isSender && !isAdmin) {
      throw httpError("Only the sending member can cancel this transfer.", 403);
    }

    const sender = await memberById(sdk, transfer.from_member_id);
    const receiver = await memberById(sdk, transfer.to_member_id);
    const product = await sdk.entities.RiceProduct.get(
      transfer.product_id,
    ).catch(() => null);
    if (!product) throw httpError("Rice variety not found.", 404);
    const qty = round2(transfer.quantity);

    if (data.action === "confirm") {
      await changeReserved(sdk, {
        memberId: sender.member_id,
        productId: product.id,
        delta: -qty,
      });
      await applyMemberStock(sdk, { member: sender, product, delta: -qty });
      await applyMemberStock(sdk, { member: receiver, product, delta: qty });
      await sdk.entities.RiceTransfer.update(transfer.id, {
        status: "completed",
        completed_date: new Date().toISOString(),
      });
    } else {
      await changeReserved(sdk, {
        memberId: sender.member_id,
        productId: product.id,
        delta: -qty,
      });
      await sdk.entities.RiceTransfer.update(transfer.id, {
        status: data.action === "reject" ? "rejected" : "cancelled",
      });
    }

    const verb =
      data.action === "confirm"
        ? "completed"
        : data.action === "reject"
          ? "rejected"
          : "cancelled";
    await logAudit(sdk, actor, {
      action: `transfer_${verb}`,
      entity_type: "RiceTransfer",
      ref_number: transfer.ref_number,
      details: `Transfer of ${qty} sacks ${verb}: ${sender.full_name} → ${receiver.full_name}`,
    });

    const message = `Transfer ${transfer.ref_number} of ${qty} sacks of ${product.name} was ${verb}.`;
    await notify(sdk, sender.user_email, {
      title: "Transfer update",
      message,
      kind: "transfer",
      link: "/transfers",
    });
    await notify(sdk, receiver.user_email, {
      title: "Transfer update",
      message,
      kind: "transfer",
      link: "/transfers",
    });

    return { status: verb, ref_number: transfer.ref_number };
  });

/** An officer records a transfer on behalf of two members; it waits for approval. */
export const recordMemberTransfer = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(
    z.object({
      from_member_record_id: z.string(),
      to_member_record_id: z.string(),
      product_id: z.string(),
      quantity: z.coerce.number().positive().max(100000),
      note: z.string().max(300).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const { db: sdk, actor } = context;
    requireModule(actor, "transfers");
    if (actor.position === "member")
      throw httpError("Officer access required.", 403);

    const sender = await memberByRecordId(sdk, data.from_member_record_id);
    const receiver = await memberByRecordId(sdk, data.to_member_record_id);
    if (sender.id === receiver.id)
      throw httpError("Choose two different members.", 400);
    if (sender.status !== "active" || receiver.status !== "active") {
      throw httpError("Both members must be active.", 400);
    }

    const product = await sdk.entities.RiceProduct.get(data.product_id).catch(
      () => null,
    );
    if (!product) throw httpError("Rice variety not found.", 404);

    const row = await memberStockRow(sdk, sender.member_id, product.id);
    const available = availableOf(row);
    const qty = round2(data.quantity);
    if (available < qty) {
      throw httpError(
        `${sender.full_name} only has ${available} sacks of ${product.name} available.`,
        400,
      );
    }

    await changeReserved(sdk, {
      memberId: sender.member_id,
      productId: product.id,
      delta: qty,
    });

    const ref = makeRef("T");
    const transfer = await sdk.entities.RiceTransfer.create({
      ref_number: ref,
      from_member_id: sender.member_id,
      from_member_name: sender.full_name,
      from_member_email: sender.user_email,
      to_member_id: receiver.member_id,
      to_member_name: receiver.full_name,
      to_member_email: receiver.user_email,
      product_id: product.id,
      product_name: product.name,
      sack_weight_kg: product.sack_weight_kg ?? 0,
      quantity: qty,
      note: data.note ?? "",
      status: "pending",
    });

    const by = actor.member?.full_name || actor.email;
    await logAudit(sdk, actor, {
      action: "transfer_recorded",
      entity_type: "RiceTransfer",
      ref_number: ref,
      details: `${qty} sacks of ${product.name} from ${sender.full_name} to ${receiver.full_name} — recorded by ${by}`,
    });
    await notify(sdk, receiver.user_email, {
      title: "Rice transfer recorded for you",
      message: `${qty} sacks of ${product.name} from ${sender.full_name} were recorded by ${by}. Reference ${ref}.`,
      kind: "transfer",
      link: "/transfers",
    });
    await notify(sdk, sender.user_email, {
      title: "Rice transfer recorded for you",
      message: `${qty} sacks of ${product.name} to ${receiver.full_name} were recorded by ${by} and are held until approved. Reference ${ref}.`,
      kind: "transfer",
      link: "/transfers",
    });

    return { transfer, ref_number: ref };
  });

/* -------------------------------------------------------------- remittances */

export const recordRemittance = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(
    z.object({
      member_record_id: z.string(),
      amount: z.coerce.number().positive(),
      method: z.enum(["cash", "gcash", "bank", "other"]),
      or_number: z.string().max(60).optional(),
      remarks: z.string().max(300).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const { db: sdk, actor } = context;
    requireModule(actor, "collections");

    const member = await memberByRecordId(sdk, data.member_record_id);
    const allocation = await allocateRemittance(sdk, {
      memberId: member.member_id,
      amount: round2(data.amount),
    });

    const ref = makeRef("R");
    const remittance = await sdk.entities.Remittance.create({
      ref_number: ref,
      member_id: member.member_id,
      member_name: member.full_name,
      member_email: member.user_email,
      amount: round2(data.amount),
      method: data.method,
      collection_date: todayManila(),
      received_by: actor.member?.full_name || actor.email,
      or_number: data.or_number ?? "",
      remarks: data.remarks ?? "",
      status: "verified",
    });

    await logAudit(sdk, actor, {
      action: "record_remittance",
      entity_type: "Remittance",
      ref_number: ref,
      details: `Remittance from ${member.full_name}`,
      amount: data.amount,
    });
    await notify(sdk, member.user_email, {
      title: "Remittance recorded",
      message: `₱${round2(data.amount).toLocaleString()} was received by the treasurer. Reference ${ref}.`,
      kind: "remittance",
      link: "/passbook",
    });

    return { remittance, ref_number: ref, unallocated: allocation.unallocated };
  });

/** Logs money turned over to an officer without posting it to sales yet. */
export const recordIncomingRemittance = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(
    z.object({
      member_record_id: z.string(),
      amount: z.coerce.number().positive(),
      method: z.enum(["cash", "gcash", "bank", "other"]),
      or_number: z.string().max(60).optional(),
      remarks: z.string().max(300).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const { db: sdk, actor } = context;
    requireModule(actor, "collections");

    const member = await memberByRecordId(sdk, data.member_record_id);
    const ref = makeRef("R");
    const remittance = await sdk.entities.Remittance.create({
      ref_number: ref,
      member_id: member.member_id,
      member_name: member.full_name,
      member_email: member.user_email,
      amount: round2(data.amount),
      method: data.method,
      collection_date: todayManila(),
      received_by: actor.member?.full_name || actor.email,
      or_number: data.or_number ?? "",
      remarks: data.remarks ?? "",
      status: "recorded",
    });

    await logAudit(sdk, actor, {
      action: "remittance_logged",
      entity_type: "Remittance",
      ref_number: ref,
      details: `Remittance from ${member.full_name} logged for verification`,
      amount: data.amount,
    });
    await notify(sdk, member.user_email, {
      title: "Remittance received — for verification",
      message: `₱${round2(data.amount).toLocaleString()} was logged by the treasurer and is waiting for verification. Reference ${ref}.`,
      kind: "remittance",
      link: "/passbook",
    });

    return { remittance, ref_number: ref };
  });

/** The treasurer checks a logged remittance against the member's sales and posts it. */
export const verifyRemittance = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(
    z.object({ id: z.string(), remarks: z.string().max(300).optional() }),
  )
  .handler(async ({ data, context }) => {
    const { db: sdk, actor } = context;
    requireModule(actor, "collections");

    const remittance = await sdk.entities.Remittance.get(data.id).catch(
      () => null,
    );
    if (!remittance) throw httpError("Remittance not found.", 404);
    if (remittance.status !== "recorded")
      throw httpError("This remittance is already verified.", 400);

    const allocation = await allocateRemittance(sdk, {
      memberId: remittance.member_id,
      amount: round2(remittance.amount),
    });

    const remarks = data.remarks
      ? [remittance.remarks, data.remarks].filter(Boolean).join(" · ")
      : (remittance.remarks ?? "");
    await sdk.entities.Remittance.update(remittance.id, {
      status: "verified",
      remarks,
    });

    await logAudit(sdk, actor, {
      action: "verify_remittance",
      entity_type: "Remittance",
      ref_number: remittance.ref_number,
      details: `Verified remittance from ${remittance.member_name} — ${allocation.touched.length} sale(s) covered`,
      amount: remittance.amount,
      after_value: `applied ${allocation.applied}, unapplied ${allocation.unallocated}`,
      remarks: data.remarks ?? "",
    });
    await notify(sdk, remittance.member_email, {
      title: "Remittance verified",
      message: `₱${round2(remittance.amount).toLocaleString()} was verified by the treasurer. Reference ${remittance.ref_number}.`,
      kind: "remittance",
      link: "/passbook",
    });

    return {
      applied: allocation.applied,
      unallocated: allocation.unallocated,
      covered: allocation.touched.length,
    };
  });

/** Removes a logged remittance that was never posted to any sale. */
export const discardRemittance = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(
    z.object({ id: z.string(), reason: z.string().max(300).optional() }),
  )
  .handler(async ({ data, context }) => {
    const { db: sdk, actor } = context;
    requireModule(actor, "collections");

    const remittance = await sdk.entities.Remittance.get(data.id).catch(
      () => null,
    );
    if (!remittance) throw httpError("Remittance not found.", 404);
    if (remittance.status !== "recorded") {
      throw httpError(
        "Only a remittance waiting for verification can be discarded.",
        400,
      );
    }

    await sdk.entities.Remittance.delete(remittance.id);
    await logAudit(sdk, actor, {
      action: "discard_remittance",
      entity_type: "Remittance",
      ref_number: remittance.ref_number,
      details: `Remittance from ${remittance.member_name} discarded before verification`,
      amount: remittance.amount,
      remarks: data.reason ?? "",
    });
    await notify(sdk, remittance.member_email, {
      title: "Remittance entry removed",
      message: `The entry ${remittance.ref_number} was removed by the treasurer before verification. Please check with the treasurer.`,
      kind: "remittance",
      link: "/payments",
    });

    return { ok: true };
  });

/* -------------------------------------------------------------- commissions */

export const saveCommissionPolicy = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(
    z.object({
      id: z.string().optional(),
      name: z.string().min(2).max(120),
      method: z.enum(["fixed_per_sack", "percent_of_price"]),
      rate: z.coerce.number().min(0),
      product_id: z.string().optional(),
      member_record_id: z.string().optional(),
      effective_date: z.string().max(20).optional(),
      status: z.enum(["active", "inactive"]).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const { db: sdk, actor } = context;
    requireModule(actor, "commissions");

    let product = null;
    if (data.product_id)
      product = await sdk.entities.RiceProduct.get(data.product_id).catch(
        () => null,
      );
    let member = null;
    if (data.member_record_id)
      member = await memberByRecordId(sdk, data.member_record_id);

    const payload = {
      name: data.name.trim(),
      method: data.method,
      rate: round2(data.rate),
      product_id: product?.id ?? "",
      product_name: product?.name ?? "",
      member_id: member?.member_id ?? "",
      member_name: member?.full_name ?? "",
      effective_date: data.effective_date || todayManila(),
      status: data.status ?? "active",
    };

    const policy = data.id
      ? await sdk.entities.CommissionPolicy.update(data.id, payload)
      : await sdk.entities.CommissionPolicy.create(payload);

    await logAudit(sdk, actor, {
      action: data.id ? "update_commission_policy" : "create_commission_policy",
      entity_type: "CommissionPolicy",
      ref_number: policy.name,
      details: `${policy.method} @ ${policy.rate}`,
    });

    return policy;
  });

export const approveCommission = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ member_record_id: z.string() }))
  .handler(async ({ data, context }) => {
    const { db: sdk, actor } = context;
    requireModule(actor, "commissions");

    const member = await memberByRecordId(sdk, data.member_record_id);
    const pending = pageItems(
      await sdk.entities.CommissionEarning.filter({
        member_id: member.member_id,
        status: "pending",
      }),
    );
    if (!pending.length)
      throw httpError("There are no pending commissions for this member.", 400);

    await sdk.entities.CommissionEarning.updateMany(
      { member_id: member.member_id, status: "pending" },
      { $set: { status: "approved" } },
    );
    const total = round2(pending.reduce((sum, e) => sum + (e.amount ?? 0), 0));

    await logAudit(sdk, actor, {
      action: "approve_commission",
      entity_type: "CommissionEarning",
      ref_number: member.member_id,
      details: `Approved ${pending.length} commission entries for ${member.full_name}`,
      amount: total,
    });
    await notify(sdk, member.user_email, {
      title: "Commission approved",
      message: `Your commission of ₱${total.toLocaleString()} was approved and is ready for payout.`,
      kind: "commission",
      link: "/passbook",
    });

    return { approved: pending.length, total };
  });

export const payCommission = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(
    z.object({
      member_record_id: z.string(),
      method: z.enum(["cash", "gcash", "bank", "other"]),
      remarks: z.string().max(300).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const { db: sdk, actor } = context;
    requireModule(actor, "commissions");

    const member = await memberByRecordId(sdk, data.member_record_id);
    const approved = pageItems(
      await sdk.entities.CommissionEarning.filter({
        member_id: member.member_id,
        status: "approved",
      }),
    );
    if (!approved.length)
      throw httpError("There are no approved commissions to pay out.", 400);

    const total = round2(approved.reduce((sum, e) => sum + (e.amount ?? 0), 0));
    const ref = makeRef("CP");
    const payout = await sdk.entities.CommissionPayout.create({
      ref_number: ref,
      member_id: member.member_id,
      member_name: member.full_name,
      member_email: member.user_email,
      amount: total,
      method: data.method,
      payout_date: todayManila(),
      paid_by: actor.member?.full_name || actor.email,
      remarks: data.remarks ?? "",
      earning_ids: approved.map((e) => e.id),
    });

    await sdk.entities.CommissionEarning.updateMany(
      { member_id: member.member_id, status: "approved" },
      { $set: { status: "paid" } },
    );

    await logAudit(sdk, actor, {
      action: "commission_payout",
      entity_type: "CommissionPayout",
      ref_number: ref,
      details: `Commission paid to ${member.full_name}`,
      amount: total,
    });
    await notify(sdk, member.user_email, {
      title: "Commission paid",
      message: `Your commission of ₱${total.toLocaleString()} was paid. Reference ${ref}.`,
      kind: "commission",
      link: "/payments",
    });

    return { payout, ref_number: ref, total };
  });

/* --------------------------------------------- announcements and settings */

export const postAnnouncement = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(
    z.object({
      title: z.string().min(3).max(140),
      body: z.string().min(3).max(2000),
      pinned: z.boolean().optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const { db: sdk, actor } = context;
    requireModule(actor, "announcements");

    const announcement = await sdk.entities.Announcement.create({
      title: data.title.trim(),
      body: data.body.trim(),
      posted_by:
        actor.member?.full_name || actor.user?.full_name || actor.email,
      pinned: !!data.pinned,
    });

    const members = pageItems(
      await sdk.entities.Member.filter({ status: "active" }),
    );
    for (const member of members.slice(0, 300)) {
      await notify(sdk, member.user_email, {
        title: data.title.trim(),
        message: data.body.trim().slice(0, 180),
        kind: "announcement",
        link: "/announcements",
      });
    }

    await logAudit(sdk, actor, {
      action: "post_announcement",
      entity_type: "Announcement",
      ref_number: data.title.trim(),
      details: "Cooperative announcement posted",
    });

    return announcement;
  });

export const markNotificationsRead = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ ids: z.array(z.string()).optional() }))
  .handler(async ({ data, context }) => {
    const { db, actor } = context;
    const rows = await db.entities.Notification.filter({ read: false });
    for (const row of rows) {
      if (
        (row.recipient_email === actor.email ||
          (actor.position !== "member" &&
            row.recipient_email === "officers")) &&
        (!data.ids?.length || data.ids.includes(row.id))
      )
        await db.entities.Notification.update(row.id, { read: true });
    }
    return { ok: true };
  });

export const saveSettings = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(
    z.object({
      id: z.string().optional(),
      coop_name: z.string().min(2).max(140),
      address: z.string().max(300).optional(),
      contact_number: z.string().max(60).optional(),
      receipt_footer: z.string().max(300).optional(),
      logo_url: z.string().max(500).optional(),
      allow_commission_deduction: z.boolean().optional(),
      default_language: z.enum(["en", "fil"]).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const { db: sdk, actor } = context;
    requireModule(actor, "settings");

    const payload = {
      coop_name: data.coop_name.trim(),
      address: data.address ?? "",
      contact_number: data.contact_number ?? "",
      receipt_footer: data.receipt_footer ?? "",
      logo_url: data.logo_url ?? "",
      allow_commission_deduction: !!data.allow_commission_deduction,
      default_language: data.default_language ?? "en",
    };
    const saved = data.id
      ? await sdk.entities.CooperativeSettings.update(data.id, payload)
      : await sdk.entities.CooperativeSettings.create(payload);

    await logAudit(sdk, actor, {
      action: "update_settings",
      entity_type: "CooperativeSettings",
      ref_number: saved.coop_name,
      details: "Cooperative settings updated",
    });

    return saved;
  });
