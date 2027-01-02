import { BarChart3, Download } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, StatCard } from "@/components/shared/blocks";
import { SalesChart } from "@/components/charts/bar-chart";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { buttonStyles } from "@/components/ui/button";
import { requireOrg } from "@/lib/auth/context";
import { formatMoney, formatNumber } from "@/lib/formatters";
import { orderStatuses } from "@/lib/validations/options";
import { getReport } from "@/features/analytics/queries";
import { resolveRange } from "@/features/analytics/range";
import { RangeFilter } from "@/features/analytics/range-filter";
import { monthlySeries } from "@/features/analytics/sales";

export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<{ range?: string; from?: string; to?: string }> }) {
  const { org } = await requireOrg();
  const t = await getTranslations();
  const locale = await getLocale();
  const params = await searchParams;
  const range = resolveRange({ ...params, range: params.range ?? "year" }, org.timezone);
  const report = await getReport(range.from, range.to);
  const money = (v: number, c: string) => formatMoney(v, c, locale);
  const unit = (u: string) => (t.has(`units.${u}`) ? t(`units.${u}`) : u);
  const series = monthlySeries(report, locale);
  const { completed, rejected, on_time, late } = report.production;

  const table = (title: string, head: string[], rows: (string | number)[][]) => (
    <Card><CardHeader title={title} /><CardBody>
      {rows.length ? (
        <div className="overflow-x-auto"><table className="tabular w-full text-sm">
          <thead><tr>{head.map((h, i) => <th key={h} scope="col" className={`border-b border-line py-2 text-xs font-medium text-ink-soft ${i ? "text-end" : "text-start"}`}>{h}</th>)}</tr></thead>
          <tbody>{rows.map((row, r) => <tr key={r} className="border-b border-line last:border-0">{row.map((cell, i) => <td key={i} className={`py-2 ${i ? "text-end whitespace-nowrap" : "font-medium"}`}>{cell}</td>)}</tr>)}</tbody>
        </table></div>
      ) : <p className="text-ink-soft">{t("analytics.noData")}</p>}
    </CardBody></Card>
  );

  return (
    <>
      <PageHeader title={t("analytics.title")} description={t("analytics.subtitle")}
        actions={<a download href={`/api/export/sales?from=${range.from}&to=${range.to}`} className={buttonStyles({ variant: "outline" })}><Download className="size-4" />CSV</a>} />
      <RangeFilter {...range} />
      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label={t("dashboard.confirmedSales")} value={<span className="text-lg">{report.sales_totals.map((s) => money(s.total, s.currency)).join(" · ") || money(0, org.currency)}</span>} />
        <StatCard label={t("analytics.orders")} value={formatNumber(Object.values(report.orders_by_status).reduce((a, b) => a + b, 0), locale)} hint={t("analytics.deliveredCount", { count: report.orders_by_status.delivered ?? 0 })} />
        <StatCard label={t("dashboard.pendingOrders")} value={formatNumber(report.pending_orders, locale)} />
        <StatCard label={t("analytics.onTime")} value={on_time + late ? `${formatNumber((on_time / (on_time + late)) * 100, locale, 0)}%` : "—"} hint={t("analytics.batchLine", { completed: report.batches_completed, rejected: formatNumber(rejected, locale), produced: formatNumber(completed, locale) })} />
      </div>
      <Card className="mb-6"><CardHeader title={t("analytics.monthly")} /><CardBody className="space-y-6">
        {series.length ? series.map((s) => <div key={s.currency}><p className="mb-1 text-xs font-semibold">{s.currency}</p><SalesChart data={s.data} currency={s.currency} label={`${t("analytics.monthly")} (${s.currency})`} /></div>)
          : <EmptyState icon={BarChart3} title={t("dashboard.noSales")} description={t("dashboard.noSalesHint")} />}
      </CardBody></Card>
      <div className="grid gap-6 lg:grid-cols-2">
        {table(t("analytics.byProduct"), [t("order.product"), t("order.quantity"), t("order.total")], report.by_product.map((p) => [p.name, `${formatNumber(p.quantity, locale)} ${unit(p.unit)}`, money(p.total, p.currency)]))}
        {table(t("analytics.byBuyer"), [t("order.buyer_id"), t("analytics.orders"), t("order.total")], report.by_buyer.map((b) => [b.name, b.orders, money(b.total, b.currency)]))}
        {table(t("analytics.byCategory"), [t("product.category_id"), t("order.total")], report.by_category.map((c) => [c.name ?? t("product.noCategory"), money(c.total, c.currency)]))}
        {table(t("analytics.byStatus"), [t("common.status"), t("analytics.orders")], orderStatuses.filter((s) => report.orders_by_status[s]).map((s) => [t(`orderStatus.${s}`), report.orders_by_status[s]]))}
        {table(t("analytics.inventory"), [t("product.unit"), t("inventory.onHand")], report.stock_by_unit.map((s) => [unit(s.unit), formatNumber(s.quantity, locale)]))}
        {table(t("dashboard.lowStock"), [t("order.product"), t("inventory.onHand")], report.low_stock.map((p) => [p.name, `${formatNumber(p.quantity, locale)} ${unit(p.unit)}`]))}
      </div>
    </>
  );
}
