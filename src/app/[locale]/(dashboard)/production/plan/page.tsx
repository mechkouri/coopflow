import { CheckCircle2, Factory } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, LinkButton } from "@/components/shared/blocks";
import { Card } from "@/components/ui/card";
import { requireOrg } from "@/lib/auth/context";
import { formatNumber } from "@/lib/formatters";
import { Link } from "@/lib/i18n/routing";
import { getProductionPlan } from "@/features/production/queries";

export default async function PlanPage() {
  const { can } = await requireOrg();
  const t = await getTranslations();
  const locale = await getLocale();
  const rows = await getProductionPlan();
  const unit = (u: string) => (t.has(`units.${u}`) ? t(`units.${u}`) : u);
  return (
    <>
      <PageHeader title={t("plan.title")} description={t("plan.subtitle")} breadcrumbs={[{ label: t("batch.title"), href: "/production" }, { label: t("plan.title") }]} />
      {!rows.length ? <Card><EmptyState icon={CheckCircle2} title={t("plan.covered")} description={t("plan.coveredBody")} /></Card> : (
        <ul className="space-y-3">
          {rows.map((row) => (
            <li key={row.id}>
              <Card className="flex flex-wrap items-center gap-4 p-4">
                <div className="min-w-48 flex-1">
                  <Link href={`/products/${row.id}`} className="font-semibold hover:text-primary">{row.name}</Link>
                  <div className="font-mono text-xs text-ink-soft" dir="ltr">{row.sku}</div>
                </div>
                <dl className="flex gap-6 text-center">
                  {([["openOrders", row.open], ["inStock", row.onHand], ["incoming", row.planned]] as const).map(([key, value]) => (
                    <div key={key}><dt className="text-xs text-ink-soft">{t(`plan.${key}`)}</dt><dd className="tabular font-medium">{formatNumber(value, locale)}</dd></div>
                  ))}
                </dl>
                <div className="ms-auto flex items-center gap-4">
                  <div className="text-end">
                    <div className="text-xs text-ink-soft">{t("plan.toMake")}</div>
                    <div className="tabular text-xl font-semibold text-terracotta-ink">{formatNumber(row.toMake, locale)} <span className="text-xs font-medium">{unit(row.unit)}</span></div>
                  </div>
                  {can("production.write") && <LinkButton href={`/production/new?product=${row.id}&qty=${row.toMake}`} size="sm"><Factory className="size-4" />{t("plan.planBatch")}</LinkButton>}
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
