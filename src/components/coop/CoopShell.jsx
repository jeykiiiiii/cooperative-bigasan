import { useEffect, useState } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import {
  LayoutDashboard, Users, Warehouse, PackageCheck, ArrowLeftRight, ReceiptText,
  Banknote, BadgePercent, BookOpen, FileText, BarChart3, Megaphone, ShieldCheck,
  Settings as SettingsIcon, Home, Boxes, Wallet, QrCode, Bell, Menu, LogOut, Wheat,
} from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { useT } from "@/lib/i18n";
import { useActor } from "@/lib/useActor";
import { can } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import LanguageSwitch from "@/components/coop/LanguageSwitch";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

const OFFICER_NAV = [
  { to: "/dashboard", module: "dashboard", label: "nav.dashboard", icon: LayoutDashboard },
  { to: "/members", module: "members", label: "nav.members", icon: Users },
  { to: "/scan", module: "scan", label: "nav.scan", icon: QrCode },
  { to: "/inventory", module: "inventory", label: "nav.inventory", icon: Warehouse },
  { to: "/rice-distribution", module: "distribution", label: "nav.distribution", icon: PackageCheck },
  { to: "/transfers", module: "transfers", label: "nav.transfers", icon: ArrowLeftRight },
  { to: "/rice-transfers", module: "transfers", label: "nav.riceTransfers", icon: ArrowLeftRight },
  { to: "/sales-record", module: "sales", label: "nav.salesRecord", icon: ReceiptText },
  { to: "/sales-entry", module: "sales", label: "nav.recordSale", icon: ReceiptText },
  { to: "/remittance-tracking", module: "collections", label: "nav.collections", icon: Banknote },
  { to: "/remittance-management", module: "collections", label: "nav.remittanceManagement", icon: Banknote },
  { to: "/commissions", module: "commissions", label: "nav.commissions", icon: BadgePercent },
  { to: "/passbook", module: "passbook", label: "nav.passbook", icon: BookOpen },
  { to: "/receipts", module: "receipts", label: "nav.receipts", icon: FileText },
  { to: "/transaction-reports", module: "reports", label: "nav.reports", icon: BarChart3 },
  { to: "/cooperative-reports", module: "reports", label: "nav.cooperativeReports", icon: BarChart3 },
  { to: "/announcements", module: "announcements", label: "nav.announcements", icon: Megaphone },
  { to: "/audit", module: "audit", label: "nav.audit", icon: ShieldCheck },
  { to: "/settings", module: "settings", label: "nav.settings", icon: SettingsIcon },
];

const MEMBER_NAV = [
  { to: "/dashboard", label: "nav.dashboard", icon: Home },
  { to: "/my-inventory", label: "nav.myInventory", icon: Boxes },
  { to: "/passbook", label: "nav.myPassbook", icon: BookOpen },
  { to: "/sales-entry", label: "nav.recordSale", icon: ReceiptText },
  { to: "/sales-record", label: "nav.salesRecord", icon: FileText },
  { to: "/transfers", label: "nav.transferRice", icon: ArrowLeftRight },
  { to: "/payments", label: "nav.myPayments", icon: Wallet },
  { to: "/my-qr", label: "nav.myQr", icon: QrCode },
  { to: "/notifications", label: "nav.notifications", icon: Bell },
  { to: "/settings", label: "nav.settings", icon: SettingsIcon },
];

// Every route is built and ready for in-app navigation.
const READY = [
  "/", "/dashboard", "/members", "/scan", "/inventory", "/stock-management",
  "/distribution", "/rice-distribution", "/transfers", "/sales", "/sales-entry",
  "/collections", "/remittance-tracking", "/commissions", "/passbook", "/receipts",
  "/reports", "/transaction-reports", "/cooperative-reports", "/sales-record",
  "/announcements", "/audit", "/settings", "/remittance-management", "/rice-transfers",
  "/my-inventory", "/payments", "/my-qr", "/notifications",
];

function NavRow({ item, label, Icon, active, onNavigate, compact }) {
  const className = cn(
    "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-medium transition-colors",
    active
      ? "bg-white/12 text-white"
      : "text-[hsl(var(--sidebar-foreground))]/75 hover:bg-white/8 hover:text-white",
    compact && "py-2"
  );
  const inner = (
    <>
      <Icon className="h-[19px] w-[19px] shrink-0" strokeWidth={1.9} />
      <span className="truncate">{label}</span>
    </>
  );

  if (READY.includes(item.to)) {
    return (
      <Link to={item.to} className={className} onClick={onNavigate} activeOptions={{ exact: item.to === "/" }}>
        {inner}
      </Link>
    );
  }
  return (
    <a href={item.to} className={className} onClick={onNavigate}>
      {inner}
    </a>
  );
}

function Brand({ t }) {
  return (
    <div className="flex items-center gap-3">
      <span className="grid h-10 w-10 place-items-center rounded-xl bg-[hsl(var(--sidebar-primary))] text-[hsl(var(--sidebar-primary-foreground))]">
        <Wheat className="h-5 w-5" strokeWidth={1.9} />
      </span>
      <div className="leading-tight">
        <p className="font-display text-[15px] font-semibold text-white">{t("app.name")}</p>
        <p className="text-[11px] text-[hsl(var(--sidebar-foreground))]/60">{t("app.tagline")}</p>
      </div>
    </div>
  );
}

export default function CoopShell({ children }) {
  const { t, lang, setLang } = useT();
  const { position, isOfficer, displayName, user } = useActor();
  const { logout } = useAuth();

  // Follow the language saved on the member's account.
  useEffect(() => {
    const saved = user?.data?.language;
    if (saved && saved !== lang) setLang(saved);
  }, [user?.data?.language]); // eslint-disable-line react-hooks/exhaustive-deps

  const pathname = useLocation().pathname;
  const [menuOpen, setMenuOpen] = useState(false);

  const items = isOfficer
    ? OFFICER_NAV.filter((i) => can(position, i.module))
    : MEMBER_NAV;
  const initials = (displayName || "?")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();

  const isActive = (to) => (to === "/" ? pathname === "/" : pathname.startsWith(to));

  const navList = (compact, onNavigate) =>
    items.map((item) => (
      <NavRow
        key={item.to}
        item={item}
        label={t(item.label)}
        Icon={item.icon}
        active={isActive(item.to)}
        onNavigate={onNavigate}
        compact={compact}
      />
    ));

  return (
    <div className="min-h-screen bg-background lg:grid lg:grid-cols-[266px_1fr]">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen flex-col bg-[hsl(var(--sidebar-background))] px-4 py-5 lg:flex">
        <Brand t={t} />
        <nav className="mt-6 flex-1 space-y-1 overflow-y-auto pr-1">{navList(false)}</nav>
        <div className="mt-4 rounded-xl bg-white/8 p-3">
          <p className="truncate text-sm font-semibold text-white">{displayName}</p>
          <p className="text-[11px] uppercase tracking-[0.12em] text-[hsl(var(--sidebar-foreground))]/60">
            {t(`role.${position}`)}
          </p>
          <button
            type="button"
            onClick={logout}
            className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-[hsl(var(--sidebar-foreground))]/70 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" /> {t("nav.signOut")}
          </button>
        </div>
      </aside>

      <div className="flex min-h-screen flex-col">
        {/* Mobile / top bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-border bg-background/95 px-4 py-3 backdrop-blur lg:hidden">
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger asChild>
              <button
                type="button"
                className="grid h-10 w-10 place-items-center rounded-xl border border-border bg-white text-foreground"
                aria-label={t("nav.menu")}
              >
                <Menu className="h-5 w-5" />
              </button>
            </SheetTrigger>
            <SheetContent
              side="left"
              className="w-[280px] border-none bg-[hsl(var(--sidebar-background))] p-4"
            >
              <SheetHeader className="sr-only">
                <SheetTitle>{t("nav.menu")}</SheetTitle>
              </SheetHeader>
              <Brand t={t} />
              <nav className="mt-5 space-y-1">{navList(false, () => setMenuOpen(false))}</nav>
              <button
                type="button"
                onClick={logout}
                className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-[hsl(var(--sidebar-foreground))]/70"
              >
                <LogOut className="h-3.5 w-3.5" /> {t("nav.signOut")}
              </button>
            </SheetContent>
          </Sheet>
          <div className="flex items-center gap-2">
            <LanguageSwitch />
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary text-sm font-semibold text-primary-foreground">
              {initials}
            </span>
          </div>
        </header>

        {/* Desktop top strip */}
        <div className="hidden items-center justify-end gap-3 px-8 pt-6 lg:flex">
          <LanguageSwitch />
          <div className="flex items-center gap-2 rounded-full border border-border bg-white px-2 py-1.5">
            <span className="grid h-7 w-7 place-items-center rounded-full bg-secondary text-[11px] font-bold text-primary">
              {initials}
            </span>
            <span className="pr-1 text-xs font-medium text-foreground">{t(`role.${position}`)}</span>
          </div>
        </div>

        <main className="flex-1 px-4 pb-24 pt-4 sm:px-6 lg:px-8 lg:pb-10 lg:pt-4">
          {children}
        </main>

        {/* Member bottom navigation */}
        {!isOfficer ? (
          <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-border bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
            {MEMBER_NAV.slice(0, 4).map((item) => {
              const active = isActive(item.to);
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={cn(
                    "flex flex-col items-center gap-1 py-2.5 text-[10px] font-medium",
                    active ? "text-primary" : "text-muted-foreground"
                  )}
                >
                  <Icon className="h-5 w-5" strokeWidth={active ? 2.3 : 1.9} />
                  <span className="max-w-[64px] truncate text-center leading-tight">
                    {t(item.label)}
                  </span>
                </Link>
              );
            })}
            <Sheet>
              <SheetTrigger asChild>
                <button type="button" className="flex flex-col items-center gap-1 py-2.5 text-[10px] font-medium text-muted-foreground">
                  <Menu className="h-5 w-5" strokeWidth={1.9} />
                  <span>{t("nav.more")}</span>
                </button>
              </SheetTrigger>
              <SheetContent side="bottom" className="rounded-t-3xl">
                <SheetHeader>
                  <SheetTitle className="font-display">{t("nav.menu")}</SheetTitle>
                </SheetHeader>
                <div className="mt-3 grid grid-cols-2 gap-2 pb-4">
                  {MEMBER_NAV.map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.to}
                        to={item.to}
                        className="flex items-center gap-2 rounded-xl border border-border bg-white px-3 py-3 text-sm font-medium"
                      >
                        <Icon className="h-[18px] w-[18px] text-primary" />
                        {t(item.label)}
                      </Link>
                    );
                  })}
                </div>
              </SheetContent>
            </Sheet>
          </nav>
        ) : null}
      </div>
    </div>
  );
}