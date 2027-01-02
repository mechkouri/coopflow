"use client";
import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { BarChart3, Bell, Boxes, ChevronsUpDown, Factory, LayoutDashboard, LogOut, Menu as MenuIcon, Package, PanelLeft, QrCode, ReceiptText, Search, ListChecks, Settings, Store, Users, Warehouse, Check, Plus, HandCoins, Wallet, ShieldCheck, type LucideIcon } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Menu, MenuItem, MenuSeparator } from "@/components/ui/menu";
import { Logo } from "@/components/shared/logo";
import { LanguageSwitcher } from "./language-switcher";
import { CommandMenu, actionIcons, type Command } from "./command-menu";
import { Link, usePathname, useRouter } from "@/lib/i18n/routing";
import { signOut } from "@/features/auth/actions";
import { switchOrganization } from "@/features/organizations/actions";
import { cn } from "@/lib/utils/cn";
import { can, type Role } from "@/lib/permissions";

type Props = {
  children: React.ReactNode; userName: string; role: string; collapsedDefault: boolean;
  org: { id: string; name: string; slug: string; city: string | null }; organizations: { id: string; name: string }[];
  counts: { orders: number; low: number; unread: number };
};

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");

export function AppShell({ children, userName, role, org, organizations, counts, collapsedDefault }: Props) {
  const t = useTranslations();
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(collapsedDefault);
  const [mobile, setMobile] = useState(false);
  const [command, setCommand] = useState(false);
  const [, start] = useTransition();

  const toggle = () => {
    setCollapsed(!collapsed);
    document.cookie = `cf_sidebar=${collapsed ? "open" : "closed"};path=/;max-age=31536000;samesite=lax`;
  };

  const nav: ([string, string, LucideIcon, number?] | null)[] = [
    ["/dashboard", "dashboard", LayoutDashboard], ["/products", "products", Package], ["/orders", "orders", ReceiptText, counts.orders],
    ["/production", "production", Factory], ["/inventory", "inventory", Warehouse, counts.low], ["/buyers", "buyers", Users],
    ["/payments", "payments", Wallet],
    ...(can(role as Role, "deliveries.write") ? [["/members", "members", HandCoins] as [string, string, LucideIcon]] : []),
    ["/traceability", "traceability", QrCode], ["/permits", "permits", ShieldCheck], ["/analytics", "analytics", BarChart3], null,
    ["/settings/catalog", "catalogue", Store], ["/notifications", "notifications", Bell, counts.unread], ["/settings", "settings", Settings],
  ];

  const commands: Command[] = [
    ...([["/orders/new", "order.create", actionIcons.order, "orders.write"], ["/products/new", "product.create", actionIcons.product, "products.write"],
      ["/buyers/new", "buyer.create", actionIcons.buyer, "buyers.write"], ["/production/new", "batch.create", actionIcons.batch, "production.write"]] as const)
      .filter(([, , , permission]) => can(role as Role, permission))
      .map(([href, key, icon]) => ({ href, label: t(key), icon, group: t("command.actions") })),
    ...[...nav.filter((n) => n !== null).map(([href, key, icon]) => ({ href, label: t(`nav.${key}`), icon })),
      { href: "/production/plan", label: t("plan.title"), icon: ListChecks }].map((c) => ({ ...c, group: t("command.pages") })),
  ];
  const tabs = nav.filter((n) => n !== null && ["/dashboard", "/orders", "/products", "/inventory"].includes(n[0])) as [string, string, LucideIcon, number?][];

  const links = (compact: boolean) => (
    <nav aria-label={t("nav.main")} className="space-y-1">
      {nav.map((item, i) => {
        if (!item) return <hr key={i} className="my-3 border-line" />;
        const [href, key, Icon, count] = item;
        const active = pathname === href || (pathname.startsWith(`${href}/`) && !(href === "/settings" && pathname.startsWith("/settings/catalog")));
        return (
          <Link key={href} href={href} onClick={() => setMobile(false)} aria-current={active ? "page" : undefined} title={compact ? t(`nav.${key}`) : undefined}
            className={cn("relative flex h-10 items-center gap-3 rounded-md px-3 font-medium", active ? "bg-primary-soft text-ink" : "text-ink-soft hover:bg-muted", compact && "justify-center px-0")}>
            <Icon className={cn("size-[18px] shrink-0", active && "text-primary")} />
            <span className={compact ? "sr-only" : "flex-1"}>{t(`nav.${key}`)}</span>
            {count ? (compact ? <span className="absolute end-2 top-2 size-2 rounded-full bg-terracotta" /> : <span className="rounded-full bg-primary px-1.5 text-[11px] font-semibold text-white tabular">{count}</span>) : null}
          </Link>
        );
      })}
    </nav>
  );

  const card = (compact: boolean) => (
    <div className={cn("flex items-center gap-3 rounded-lg border border-line bg-canvas p-3", compact && "justify-center border-0 bg-transparent p-0")}>
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-white">{initials(org.name)}</span>
      {!compact && <span className="min-w-0"><span className="block truncate font-semibold">{org.name}</span><span className="block truncate text-xs text-ink-soft">{org.city}</span></span>}
    </div>
  );

  return (
    <div className="flex min-h-screen">
      <a href="#content" className="sr-only focus:not-sr-only focus:fixed focus:start-2 focus:top-2 focus:z-50 focus:rounded-md focus:bg-surface focus:px-3 focus:py-2">{t("nav.skip")}</a>
      <aside className={cn("no-print sticky top-0 hidden h-screen shrink-0 flex-col border-e border-line bg-surface lg:flex", collapsed ? "w-[72px]" : "w-64")}>
        <div className={cn("flex h-16 items-center justify-between border-b border-line px-5", collapsed && "justify-center px-0")}>
          {!collapsed && <Link href="/dashboard"><Logo /></Link>}
          <button type="button" onClick={toggle} aria-label={t("nav.toggleSidebar")} aria-expanded={!collapsed} className="rounded-md p-1.5 text-ink-soft hover:bg-muted"><PanelLeft className="size-4 rtl:-scale-x-100" /></button>
        </div>
        <div className="flex-1 overflow-y-auto p-4">{links(collapsed)}</div>
        <div className="border-t border-line p-4">{card(collapsed)}</div>
      </aside>

      <CommandMenu open={command} onOpenChange={setCommand} commands={commands} />

      <Dialog open={mobile} onOpenChange={setMobile} side="start" title="CoopFlow">
        <div className="space-y-4">{links(false)}<div className="sm:hidden"><LanguageSwitcher /></div>{card(false)}</div>
      </Dialog>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-line bg-surface/90 px-4 backdrop-blur md:gap-3 md:px-6">
          <button type="button" className="rounded-md p-2 hover:bg-muted lg:hidden" onClick={() => setMobile(true)} aria-label={t("nav.openMenu")}><MenuIcon className="size-5" /></button>
          <Menu trigger={
            <button type="button" className="flex h-9 min-w-0 max-w-52 items-center gap-2 rounded-md border border-line bg-canvas px-3 text-xs font-medium" aria-label={t("nav.switchWorkspace")}>
              <span className="size-2 shrink-0 rounded-full bg-primary" /><span className="truncate">{org.name}</span><ChevronsUpDown className="size-3 shrink-0 text-ink-soft" />
            </button>}>
            {organizations.map((o) => (
              <MenuItem key={o.id} onSelect={() => start(async () => { await switchOrganization(o.id); router.push("/dashboard"); router.refresh(); })}>
                <Check className={cn("size-4", o.id !== org.id && "invisible")} />{o.name}
              </MenuItem>
            ))}
            <MenuSeparator />
            <MenuItem onSelect={() => router.push("/onboarding")}><Plus className="size-4" />{t("nav.newWorkspace")}</MenuItem>
          </Menu>
          <button type="button" onClick={() => setCommand(true)} aria-keyshortcuts="Control+K Meta+K"
            className="hidden h-9 max-w-md flex-1 items-center gap-2 rounded-md border border-line bg-canvas px-3 text-start text-ink-soft hover:border-sage md:flex">
            <Search className="size-4 shrink-0" /><span className="flex-1 truncate">{t("nav.search")}</span>
            <kbd dir="ltr" className="rounded border border-line bg-surface px-1.5 font-mono text-[11px]">Ctrl K</kbd>
          </button>
          <div className="ms-auto flex items-center gap-2">
            <button type="button" onClick={() => setCommand(true)} className="rounded-md p-2 hover:bg-muted md:hidden" aria-label={t("nav.search")}><Search className="size-5" /></button>
            <span className="hidden sm:block"><LanguageSwitcher /></span>
            <Link href="/notifications" className="relative rounded-md p-2 hover:bg-muted" aria-label={t("nav.unread", { count: counts.unread })}>
              <Bell className="size-[18px]" />{counts.unread > 0 && <span className="absolute end-1.5 top-1.5 size-2 rounded-full bg-terracotta" />}
            </Link>
            <Menu trigger={
              <button type="button" className="flex items-center gap-2 rounded-md p-1 hover:bg-muted" aria-label={t("nav.userMenu")}>
                <span className="flex size-8 items-center justify-center rounded-full bg-sage-soft text-xs font-semibold">{initials(userName)}</span>
                <span className="hidden text-start xl:block"><span className="block text-[13px] font-medium leading-4">{userName}</span><span className="block text-xs text-ink-soft">{t(`roles.${role}`)}</span></span>
              </button>}>
              <MenuItem onSelect={() => router.push("/settings/account")}><Settings className="size-4" />{t("nav.account")}</MenuItem>
              <MenuItem onSelect={() => router.push(`/c/${org.slug}`)}><Boxes className="size-4" />{t("nav.viewCatalogue")}</MenuItem>
              <MenuSeparator />
              <MenuItem onSelect={() => start(async () => { await signOut(); })}><LogOut className="size-4 rtl:rotate-180" />{t("nav.signOut")}</MenuItem>
            </Menu>
          </div>
        </header>
        <main id="content" className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-6 md:px-8 md:py-8 max-lg:pb-28">{children}</main>
        <nav aria-label={t("nav.main")} className="no-print fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-30 mx-auto grid max-w-md grid-cols-5 rounded-2xl border border-line bg-surface/95 p-1 shadow-pop backdrop-blur lg:hidden">
          {tabs.map(([href, key, Icon, count]) => {
            const active = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link key={href} href={href} aria-current={active ? "page" : undefined} className={cn("relative flex h-14 flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-medium", active ? "bg-primary text-white" : "text-ink-soft")}>
                <Icon className="size-5" /><span className="max-w-full truncate px-1">{t(`nav.${key}`)}</span>
                {count ? <span className="absolute end-1/4 top-2 size-2 rounded-full bg-terracotta" /> : null}
              </Link>
            );
          })}
          <button type="button" onClick={() => setMobile(true)} className="flex h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-ink-soft"><MenuIcon className="size-5" />{t("nav.more")}</button>
        </nav>
      </div>
    </div>
  );
}
