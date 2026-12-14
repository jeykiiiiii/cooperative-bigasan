import { can } from "./permissions.js";

export function httpError(message, status = 400) {
  return Object.assign(new Error(message), { status });
}

export function round2(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

/** Reference numbers are readable and unique: CB-D-251214-4821 */
export function makeRef(prefix) {
  const now = new Date();
  const y = String(now.getFullYear()).slice(-2);
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const rand = Math.floor(Math.random() * 9000 + 1000);
  return `CB-${prefix}-${y}${m}${d}-${rand}`;
}

export function todayManila() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Manila" });
}

export function pageItems(result) {
  if (!result) return [];
  return Array.isArray(result) ? result : result.items ?? [];
}

/** The signed-in person in cooperative terms. */
export async function resolveActor(sdk, user) {

  let member = null;
  if (user?.email) {
    const rows = await sdk.entities.Member.filter({ user_email: user.email });
    member = pageItems(rows)[0] ?? null;
  }
  const position = member?.position || "member";
  return { user, position, member, email: user?.email ?? "" };
}

export function requireModule(actor, module, action = "manage") {
  if (!can(actor.position, module, action)) {
    throw httpError("You do not have permission to do this.", 403);
  }
}

export function requireMemberRecord(actor) {
  if (!actor.member) throw httpError("This account is not linked to a cooperative member.", 400);
  if (actor.member.status !== "active") throw httpError("This membership is not active.", 400);
  return actor.member;
}

export async function logAudit(sdk, actor, payload) {
  await sdk.entities.AuditLog.create({
    actor_email: actor.email,
    actor_name: actor.member?.full_name || actor.user?.full_name || actor.email,
    actor_position: actor.position,
    action: payload.action,
    entity_type: payload.entity_type ?? "",
    ref_number: payload.ref_number ?? "",
    details: payload.details ?? "",
    amount: round2(payload.amount ?? 0),
    before_value: payload.before_value ?? "",
    after_value: payload.after_value ?? "",
    remarks: payload.remarks ?? "",
  });
}

export async function notify(sdk, email, { title, message, kind = "system", link = "/" }) {
  if (!email) return;
  await sdk.entities.Notification.create({
    recipient_email: email,
    title,
    message,
    kind,
    link,
    read: false,
  });
}

export function notifyOfficers(sdk, payload) {
  return notify(sdk, "officers", payload);
}

export async function getSettings(sdk) {
  const rows = await sdk.entities.CooperativeSettings.list({ sort: "-created_date", limit: 1 });
  return pageItems(rows)[0] ?? null;
}

export async function memberStockRow(sdk, memberId, productId) {
  const rows = await sdk.entities.MemberInventory.filter({
    member_id: memberId,
    product_id: productId,
  });
  return pageItems(rows)[0] ?? null;
}

/**
 * Applies a change to a member's usable sacks for one product.
 * delta > 0 adds stock, delta < 0 removes it. Never goes below zero.
 */
export async function applyMemberStock(sdk, { member, product, delta }) {
  const row = await memberStockRow(sdk, member.member_id, product.id);
  const nextQty = round2((row?.qty_available ?? 0) + delta);
  if (nextQty < 0) throw httpError("Not enough rice in this member's inventory.", 400);

  if (row) {
    return sdk.entities.MemberInventory.update(row.id, { qty_available: nextQty });
  }
  return sdk.entities.MemberInventory.create({
    member_id: member.member_id,
    member_name: member.full_name,
    member_email: member.user_email,
    product_id: product.id,
    product_name: product.name,
    sack_weight_kg: product.sack_weight_kg ?? 0,
    qty_available: nextQty,
    qty_reserved: 0,
  });
}

export async function changeReserved(sdk, { memberId, productId, delta }) {
  const row = await memberStockRow(sdk, memberId, productId);
  if (!row) throw httpError("Rice stock not found for this member.", 400);
  const next = round2((row.qty_reserved ?? 0) + delta);
  if (next < 0) throw httpError("Reserved stock cannot go below zero.", 400);
  return sdk.entities.MemberInventory.update(row.id, { qty_reserved: next });
}

export function availableOf(row) {
  return round2((row?.qty_available ?? 0) - (row?.qty_reserved ?? 0));
}

/** Picks the most specific active commission policy and computes the earning. */
export async function resolveCommission(sdk, { memberId, productId, pricePerSack, quantity }) {
  const policies = pageItems(
    await sdk.entities.CommissionPolicy.filter({ status: "active" })
  );
  const eligible = policies.filter(
    (p) =>
      (!p.product_id || p.product_id === productId) &&
      (!p.member_id || p.member_id === memberId)
  );
  if (!eligible.length) return { amount: 0, method: null, rate_applied: 0, policy: null };

  const score = (p) => (p.member_id ? 2 : 0) + (p.product_id ? 1 : 0);
  eligible.sort((a, b) => {
    const diff = score(b) - score(a);
    if (diff !== 0) return diff;
    return String(b.effective_date ?? "").localeCompare(String(a.effective_date ?? ""));
  });

  const policy = eligible[0];
  const amount =
    policy.method === "fixed_per_sack"
      ? policy.rate * quantity
      : (policy.rate / 100) * pricePerSack * quantity;

  return { amount: round2(amount), method: policy.method, rate_applied: policy.rate, policy };
}

/** Splits a remittance across a member's unpaid sales, oldest first. */
export async function allocateRemittance(sdk, { memberId, amount }) {
  const sales = pageItems(
    await sdk.entities.RiceSale.filter({ member_id: memberId })
  )
    .filter((s) => round2(s.balance ?? 0) > 0)
    .sort((a, b) => String(a.sale_date ?? a.created_date).localeCompare(String(b.sale_date ?? b.created_date)));

  let left = round2(amount);
  const touched = [];
  for (const sale of sales) {
    if (left <= 0) break;
    const balance = round2(sale.balance ?? 0);
    const applied = Math.min(balance, left);
    const remitted = round2((sale.remitted_amount ?? 0) + applied);
    const nextBalance = round2((sale.total_amount ?? 0) - remitted);
    await sdk.entities.RiceSale.update(sale.id, {
      remitted_amount: remitted,
      balance: nextBalance,
      remittance_status: nextBalance <= 0.009 ? "fully_remitted" : "partially_remitted",
    });
    touched.push({ id: sale.id, applied });
    left = round2(left - applied);
  }
  return { applied: round2(amount - left), unallocated: left, touched };
}