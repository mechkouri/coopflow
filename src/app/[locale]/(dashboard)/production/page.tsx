import { BadgeCheck, Factory, List, ListX, Plus, ListChecks } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, LinkButton, Progress, StatCard } from "@/components/shared/blocks";
import { Card } from "@/components/ui/card";
import { Pill } from "@/components/ui/status";
import { requireOrg } from "@/lib/auth/context";
import { formatDate, formatNumber } from "@/lib/formatters";
import { Link } from "@/lib/i18n/routing";

const columns = ["planned", "in_progress", "quality_check", "completed"] as const;

export default async function ProductionPage() {
  const { supabase, org, can } = await requireOrg();
  const t = await getTranslations();
  const locale = await getLocale();
  const select = "id, number, status, target_quantity, completed_quantity, rejected_quantity, unit, expected_date, completed_at, products(name)";
  const [active, recent] = await Promise.all([
    supabase.from("production_batches").select(select).eq("organization_id", org.id).in("status", ["planned", "in_progress", "quality_check"]).order("expected_date", { nullsFirst: false }).limit(200),
    supabase.from("production_batches").select(select).eq("organization_id", org.id).eq("status", "completed").order("completed_at", { ascending: false }).limit(20),
  ]);
  if (active.error) throw active.error;
  const batches = [...active.data, ...(recent.data ?? [])];
  const produced = (recent.data ?? []).reduce((a, b) => a + b.completed_quantity, 0);
  const rejected = (recent.data ?? []).reduce((a, b) => a + b.rejected_quantity, 0);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: org.timezone }).format(new Date());
  const unit = (u: string) => (t.has(`units.${u}`) ? t(`units.${u}`) : u);
  const create = can("production.write") ? <LinkButton href="/production/new"><Plus className="size-4" />{t("batch.create")}</LinkButton> : undefined;

  return (
    <>
      <PageHeader title={t("batch.title")} description={t("batch.subtitle")} actions={<><LinkButton href="/production/plan" variant="outline"><ListChecks className="size-4" />{t("batch.plan")}</LinkButton><LinkButton href="/production/batches" variant="outline"><List className="size-4" />{t("batch.table")}</LinkButton>{create}</>} />
      <div className="mb-6 grid grid-cols-3 gap-2 sm:gap-4">
        <StatCard label={t("dashboard.activeBatches")} value={active.data.length} icon={Factory} />
        <StatCard label={t("batch.yield")} value={produced + rejected > 0 ? `${formatNumber((produced / (produced + rejected)) * 100, locale, 1)}%` : "—"} hint={t("batch.recentBasis")} icon={BadgeCheck} />
        <StatCard label={t("batch.rejectedRecent")} value={formatNumber(rejected, locale)} hint={t("batch.recentBasis")} icon={ListX} accent />
      </div>
      {batches.length === 0 ? (
        <Card><EmptyState icon={Factory} title={t("batch.emptyTitle")} description={t("batch.emptyBody")} action={create} /></Card>
      ) : (
        <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-4">
          {columns.map((status) => {
            const items = batches.filter((b) => b.status === status);
            return (
              <section key={status} aria-label={t(`batchStatus.${status}`)} className="rounded-lg border border-line bg-canvas p-3">
                <h2 className="mb-3 flex items-center justify-between px-1 text-sm font-semibold">{t(`batchStatus.${status}`)}<Pill>{items.length}</Pill></h2>
                <ul className="space-y-3">
                  {items.map((b) => {
                    const progress = (b.completed_quantity / b.target_quantity) * 100;
                    const late = b.status !== "completed" && b.expected_date && b.expected_date < today;
                    return (
                      <li key={b.id}>
                        <Link href={`/production/${b.id}`} className="block rounded-lg border border-line bg-surface p-3 hover:border-sage">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-medium text-primary" dir="ltr">{b.number}</span>
                            {late ? <Pill tone="danger">{t("batch.late")}</Pill> : <Pill>{formatDate(b.completed_at?.slice(0, 10) ?? b.expected_date, locale, "medium")}</Pill>}
                          </div>
                          <p className="mt-2 font-semibold">{b.products?.name}</p>
                          <p className="tabular mb-2 text-[13px] text-ink-soft">{formatNumber(b.completed_quantity, locale)} / {formatNumber(b.target_quantity, locale)} {unit(b.unit)}</p>
                          <Progress value={progress} tone={progress < 50 ? "accent" : undefined} />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
