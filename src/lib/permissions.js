export const POSITIONS = [
  "president",
  "vice_president",
  "treasurer",
  "secretary",
  "inventory_officer",
  "member",
];

export const OFFICER_POSITIONS = POSITIONS.filter((p) => p !== "member");

const FULL = { view: true, manage: true };
const VIEW = { view: true, manage: false };
const NONE = { view: false, manage: false };

export const PERMISSIONS = {
  president: {
    dashboard: FULL, members: FULL, inventory: FULL, distribution: FULL, transfers: FULL,
    sales: FULL, collections: FULL, commissions: FULL, passbook: FULL, receipts: FULL,
    reports: FULL, announcements: FULL, audit: FULL, settings: FULL, scan: FULL,
  },
  vice_president: {
    dashboard: VIEW, members: VIEW, inventory: VIEW, distribution: VIEW, transfers: VIEW,
    sales: VIEW, collections: VIEW, commissions: VIEW, passbook: VIEW, receipts: VIEW,
    reports: VIEW, announcements: VIEW, audit: VIEW, settings: NONE, scan: VIEW,
  },
  treasurer: {
    dashboard: FULL, members: VIEW, inventory: VIEW, distribution: VIEW, transfers: VIEW,
    sales: VIEW, collections: FULL, commissions: FULL, passbook: VIEW, receipts: FULL,
    reports: FULL, announcements: VIEW, audit: VIEW, settings: VIEW, scan: VIEW,
  },
  secretary: {
    dashboard: VIEW, members: FULL, inventory: VIEW, distribution: VIEW, transfers: VIEW,
    sales: VIEW, collections: VIEW, commissions: VIEW, passbook: VIEW, receipts: VIEW,
    reports: FULL, announcements: FULL, audit: VIEW, settings: VIEW, scan: VIEW,
  },
  inventory_officer: {
    dashboard: VIEW, members: VIEW, inventory: FULL, distribution: FULL, transfers: VIEW,
    sales: VIEW, collections: VIEW, commissions: VIEW, passbook: VIEW, receipts: VIEW,
    reports: VIEW, announcements: VIEW, audit: VIEW, settings: VIEW, scan: FULL,
  },
  member: {
    dashboard: VIEW, members: NONE, inventory: VIEW, distribution: NONE, transfers: FULL,
    sales: FULL, collections: NONE, commissions: VIEW, passbook: VIEW, receipts: VIEW,
    reports: NONE, announcements: VIEW, audit: NONE, settings: VIEW, scan: NONE,
  },
};

export function permissionsFor(position) {
  return PERMISSIONS[position] ?? PERMISSIONS.member;
}

export function can(position, module, action = "view") {
  const entry = permissionsFor(position)[module];
  if (!entry) return false;
  return action === "manage" ? !!entry.manage : !!entry.view;
}

export function isOfficerPosition(position) {
  return position !== "member" && OFFICER_POSITIONS.includes(position);
}

export function resolvePosition(user) {
  const declared = user?.data?.position;
  if (declared && POSITIONS.includes(declared)) return declared;
  return user?.role === "admin" ? "president" : "member";
}