import { Banknote, CheckCircle2, ClipboardList, Factory, Package, Plus, ReceiptText, TriangleAlert, UserPlus, Warehouse } from "lucide-react";
import { cookies } from "next/headers";
import { getLocale, getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, LinkButton, Progress, StatCard } from "@/components/shared/blocks";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Pill, statusTone } from "@/components/ui/status";
import { SalesChart } from "@/components/charts/bar-chart";
import { requireOrg } from "@/lib/auth/context";
import { formatDate, formatMoney, formatNumber } from "@/lib/formatters";
import { Link } from "@/lib/i18n/routing";
import { getReport } from "@/features/analytics/queries";
import { resolveRange } from "@/features/analytics/range";
import { RangeFilter } from "@/features/analytics/range-filter";
import { Attention } from "@/features/dashboard/attention";
import { monthlySeries } from "@/features/analytics/sales";
import { GettingStarted, type Step } from "@/features/onboarding-checklist/checklist";

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ range?: string; from?: string; to?: string; welcome?: string }> }) {
  const { supabase, org, can } = await requireOrg();
  const t = await getTranslations();
  const locale = await getLocale();
  const params = await searchParams;
  const range = resolveRange(params, org.timezone);
  await supabase.rpc("refresh_deadline_notifications", { p_org: org.id });

  const [report, orders, batches, notes] = await Promise.all([
    getReport(range.from, range.to),
    supabase.from("orders").select("id, number, status, order_date, total, currency, buyers(company_name)").eq("organization_id", org.id).order("created_at", { ascending: false }).limit(5),
    supabase.from("production_batches").select("id, number, target_quantity, completed_quantity, expected_date, products(name)").eq("organization_id", org.id)
      .in("status", ["planned", "in_progress", "quality_check"]).order("expected_date", { nullsFirst: false }).limit(4),
    supabase.from("buyers").select("id, company_name, created_at").eq("organization_id", org.id).order("created_at", { ascending: false }).limit(4),
  ]);
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: org.timezone }).format(new Date()));
  const greeting = hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";
  const sales = report.sales_totals.map((s) => formatMoney(s.total, s.currency, locale)).join(" · ") || formatMoney(0, org.currency, locale);
  const unit = (u: string) => (t.has(`units.${u}`) ? t(`units.${u}`) : u);
  const stock = report.stock_by_unit.map((s) => `${formatNumber(s.quantity, locale)} ${unit(s.unit)}`);
  const series = monthlySeries(report, locale);

  // First-run guide: shown to owners and admins until every step is done or they close it.
  let steps: Step[] = [];
  if (can("catalog.write") && !(await cookies()).get(`cf_start_${org.id}`)) {
    const count = (table: "products" | "buyers" | "orders" | "memberships" | "invitations") => supabase.from(table).select("*", { count: "exact", head: true }).eq("organization_id", org.id);
    const [products, buyers, orderCount, members, invites, catalog] = await Promise.all([
      count("products"), count("buyers"), count("orders"), count("memberships"), count("invitations"),
      supabase.from("catalog_settings").select("is_published").eq("organization_id", org.id).maybeSingle(),
    ]);
    steps = [
      { key: "product", href: "/products/new", done: !!products.count },
      { key: "buyer", href: "/buyers/new", done: !!buyers.count },
      { key: "order", href: "/orders/new", done: !!orderCount.count },
      { key: "publish", href: "/settings/catalog", done: !!catalog.data?.is_published },
      { key: "team", href: "/settings/team", done: (members.count ?? 0) > 1 || !!invites.count },
    ];
  }

  const quick = [
    can("products.write") && ["/products/new", "product.create", Package],
    can("orders.write") && ["/orders/new", "order.create", ReceiptText],
    can("buyers.write") && ["/buyers/new", "buyer.create", UserPlus],
    can("production.write") && ["/production/new", "batch.create", Factory],
    can("inventory.write") && ["/inventory", "inventory.record", Warehouse],
  ].filter(Boolean) as [string, string, typeof Package][];

  return (
    <>
      <PageHeader title={t(`dashboard.${greeting}`, { name: org.name })} description={[org.city, formatDate(new Date(), locale, "long", org.timezone)].filter(Boolean).join(" · ")}
        actions={<div className="hidden flex-wrap gap-2 sm:flex">{quick.map(([href, key, Icon], i) => <LinkButton key={href} href={href} variant={i === 0 ? "primary" : "outline"} size="sm"><Icon className="size-4" />{t(key)}</LinkButton>)}</div>} />
      {/* phones: the same actions as a swipeable row of tiles */}
      {quick.length > 0 && (
        <div className="no-scrollbar -mx-4 mb-5 flex gap-2.5 overflow-x-auto px-4 pb-1 sm:hidden">
          {quick.map(([href, key, Icon]) => (
            <Link key={href} href={href} className="flex w-24 shrink-0 flex-col items-center gap-2 rounded-2xl border border-line bg-surface px-2 py-3 text-center text-xs font-semibold shadow-card">
              <span className="flex size-10 items-center justify-center rounded-full bg-primary-soft text-primary"><Icon className="size-5" /></span>{t(key)}
            </Link>
          ))}
        </div>
      )}
      {params.welcome && (
        <div role="status" className="mb-6 flex items-start gap-3 rounded-lg bg-primary-soft p-4">
          <CheckCircle2 className="size-5 text-primary" />
          <div><p className="font-semibold">{t("dashboard.welcomeTitle")}</p><p className="text-[13px]">{t("dashboard.welcomeBody")}</p></div>
        </div>
      )}
      {steps.some((s) => !s.done) && <GettingStarted organizationId={org.id} steps={steps} />}
      <Attention />
      <RangeFilter {...range} />
      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard hero label={t("dashboard.confirmedSales")} value={<span className={sales.length > 16 ? "text-lg" : undefined}>{sales}</span>} hint={t("dashboard.inPeriod")} icon={Banknote} />
        <StatCard label={t("dashboard.pendingOrders")} value={formatNumber(report.pending_orders, locale)} hint={t("dashboard.openOrders")} icon={ClipboardList} />
        <StatCard label={t("dashboard.availableStock")} value={<span className={stock.length > 1 ? "text-lg" : undefined}>{stock.slice(0, 2).join(" · ") || "0"}</span>} hint={t("dashboard.activeProducts", { count: report.active_products })} icon={Package} />
        <StatCard label={t("dashboard.lowStock")} value={formatNumber(report.low_stock.length, locale)} hint={report.low_stock.map((p) => p.name).join(", ") || t("dashboard.allStocked")} icon={TriangleAlert} accent={report.low_stock.length > 0} />
      </div>

      <div className="mb-6 grid grid-cols-1 gap-6 xl:grid-cols-[2fr_1fr]">
        <Card>
          <CardHeader title={t("dashboard.salesChart")} description={t("dashboard.salesChartHint")} />
          <CardBody className="min-w-0 space-y-6">
            {series.length ? series.map((s) => (
              <div key={s.currency}>{series.length > 1 && <p className="mb-1 text-xs font-semibold">{s.currency}</p>}<SalesChart data={s.data} currency={s.currency} label={`${t("dashboard.confirmedSales")} (${s.currency})`} /></div>
            )) : <EmptyState icon={Banknote} title={t("dashboard.noSales")} description={t("dashboard.noSalesHint")} />}
          </CardBody>
        </Card>
        <Card>
          <CardHeader title={t("dashboard.production")} action={<Link href="/production" className="text-xs font-medium text-primary">{t("dashboard.viewAll")}</Link>} />
          <CardBody className="space-y-3">
            <p className="text-[13px] text-ink-soft">{t("dashboard.batchSummary", { active: report.batches_active, completed: report.batches_completed })}</p>
            {batches.data?.length ? batches.data.map((b) => {
              const pct = Math.round((b.completed_quantity / b.target_quantity) * 100);
              return (
                <Link key={b.id} href={`/production/${b.id}`} className="lift block rounded-lg border border-line bg-canvas p-3">
                  <div className="mb-2 flex justify-between gap-2"><span className="font-semibold">{b.products?.name}</span><span className="tabular font-mono text-xs">{pct}%</span></div>
                  <Progress value={pct} tone={pct < 50 ? "accent" : undefined} />
                  <p className="mt-1 text-xs text-ink-soft"><bdi dir="ltr">{b.number}</bdi> · {formatDate(b.expected_date, locale)}</p>
                </Link>
              );
            }) : <EmptyState icon={Factory} title={t("dashboard.noBatches")} />}
          </CardBody>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[2fr_1fr]">
        <Card>
          <CardHeader title={t("dashboard.recentOrders")} action={<Link href="/orders" className="text-xs font-medium text-primary">{t("dashboard.viewAll")}</Link>} />
          <CardBody>
            {orders.data?.length ? (
              <ul className="divide-y divide-line">{orders.data.map((o) => (
                <li key={o.id}>
                  <Link href={`/orders/${o.id}`} className="flex items-center justify-between gap-3 py-3 hover:text-primary">
                    <span className="min-w-0"><span className="block truncate font-semibold">{o.buyers?.company_name}</span><span className="font-mono text-xs text-ink-soft" dir="ltr">{o.number}</span></span>
                    <span className="flex shrink-0 flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-4">
                      <Pill tone={statusTone[o.status]}>{t(`orderStatus.${o.status}`)}</Pill>
                      <span className="tabular font-semibold">{formatMoney(o.total, o.currency, locale)}</span>
                    </span>
                  </Link>
                </li>
              ))}</ul>
            ) : <EmptyState icon={ReceiptText} title={t("order.emptyTitle")} description={t("order.emptyBody")} action={can("orders.write") ? <LinkButton href="/orders/new"><Plus className="size-4" />{t("order.create")}</LinkButton> : undefined} />}
          </CardBody>
        </Card>
        <div className="min-w-0 space-y-6">
          <Card><CardHeader title={t("dashboard.bestSellers")} /><CardBody>
            {report.by_product.length ? <ul className="space-y-2">{report.by_product.slice(0, 5).map((p) => (
              <li key={`${p.name}-${p.currency}`} className="flex justify-between gap-2"><span className="truncate">{p.name}</span><span className="tabular font-semibold whitespace-nowrap">{formatMoney(p.total, p.currency, locale)}</span></li>
            ))}</ul> : <p className="text-ink-soft">{t("dashboard.noSales")}</p>}
          </CardBody></Card>
          <Card><CardHeader title={t("dashboard.buyerActivity")} /><CardBody>
            {notes.data?.length ? <ul className="space-y-2">{notes.data.map((b) => (
              <li key={b.id} className="flex justify-between gap-2"><Link href={`/buyers/${b.id}`} className="truncate font-medium hover:text-primary">{b.company_name}</Link><span className="text-xs text-ink-soft">{formatDate(b.created_at, locale)}</span></li>
            ))}</ul> : <p className="text-ink-soft">{t("buyer.emptyTitle")}</p>}
          </CardBody></Card>
        </div>
      </div>
    </>
  );
}
