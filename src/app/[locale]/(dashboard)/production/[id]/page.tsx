import { notFound } from "next/navigation";
import { Pencil, QrCode } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/shared/page-header";
import { Details, LinkButton, Progress } from "@/components/shared/blocks";
import { ActionButton } from "@/components/shared/action-button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Pill, statusTone } from "@/components/ui/status";
import { requireOrg } from "@/lib/auth/context";
import { formatDate, formatDateTime, formatNumber } from "@/lib/formatters";
import { uuid } from "@/lib/validations/common";
import { batchTransitions } from "@/lib/validations/options";
import { Link } from "@/lib/i18n/routing";
import { setBatchStatus } from "@/features/production/actions";
import { ProgressForm } from "@/features/production/forms";
import { getMembers } from "@/features/orders/queries";

export default async function BatchPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  const { supabase, org, can } = await requireOrg();
  const t = await getTranslations();
  const locale = await getLocale();
  const { data: b } = await supabase.from("production_batches").select("*, products(id, name)").eq("id", id).eq("organization_id", org.id).maybeSingle();
  if (!b) notFound();
  const [events, links, members] = await Promise.all([
    supabase.from("batch_events").select("*, profiles(full_name)").eq("batch_id", b.id).order("created_at", { ascending: false }),
    supabase.from("order_batch_links").select("order_id, orders(number)").eq("batch_id", b.id),
    getMembers(),
  ]);
  const write = can("production.write");
  const unit = t.has(`units.${b.unit}`) ? t(`units.${b.unit}`) : b.unit;
  const quantity = (v: number) => `${formatNumber(v, locale)} ${unit}`;

  return (
    <>
      <PageHeader title={`${b.number} · ${b.products?.name}`} breadcrumbs={[{ label: t("batch.title"), href: "/production" }, { label: b.number }]} actions={
        <>
          <LinkButton href={`/traceability/${b.id}`} variant="outline"><QrCode className="size-4" />{t("nav.traceability")}</LinkButton>
          {write && b.status !== "completed" && b.status !== "cancelled" && <LinkButton href={`/production/${b.id}/edit`} variant="outline"><Pencil className="size-4" />{t("common.edit")}</LinkButton>}
          {write && batchTransitions[b.status].map((next, i) => (
            <ActionButton key={next} variant={next === "cancelled" ? "danger" : i === 0 ? "primary" : "outline"} action={setBatchStatus.bind(null, b.id, next)}
              confirm={next === "completed" || next === "cancelled" ? { title: t(`batch.action_${next}`), description: t(`batch.confirm_${next}`) } : undefined}>
              {t(`batch.action_${next}`)}
            </ActionButton>
          ))}
        </>} />
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          <Card><CardHeader title={t("batch.progress")} action={<Pill tone={statusTone[b.status]}>{t(`batchStatus.${b.status}`)}</Pill>} /><CardBody className="space-y-4">
            <Progress value={(b.completed_quantity / b.target_quantity) * 100} />
            <Details items={[
              [t("batch.planned_quantity"), quantity(b.planned_quantity)], [t("batch.target_quantity"), quantity(b.target_quantity)],
              [t("batch.completed_quantity"), quantity(b.completed_quantity)], [t("batch.rejected_quantity"), quantity(b.rejected_quantity)],
            ]} />
            {write && (b.status === "in_progress" || b.status === "quality_check") && (
              <div className="border-t border-line pt-4"><ProgressForm key={`${b.completed_quantity}-${b.rejected_quantity}`} id={b.id} completed={String(b.completed_quantity)} rejected={String(b.rejected_quantity)} /></div>
            )}
          </CardBody></Card>
          <Card><CardHeader title={t("batch.details")} /><CardBody>
            <Details items={[
              [t("order.product"), <Link key="p" href={`/products/${b.products?.id}`} className="text-primary">{b.products?.name}</Link>],
              [t("batch.order_id"), links.data?.length ? <span key="o" className="flex flex-wrap gap-2">{links.data.map((l) => <Link key={l.order_id} href={`/orders/${l.order_id}`} className="font-mono text-xs text-primary" dir="ltr">{l.orders?.number}</Link>)}</span> : t("batch.noOrder")],
              [t("batch.start_date"), formatDate(b.start_date, locale, org.date_format)], [t("batch.expected_date"), formatDate(b.expected_date, locale, org.date_format)],
              [t("batch.completedAt"), formatDate(b.completed_at, locale, org.date_format, org.timezone)], [t("batch.assigned_to"), members.find((m) => m.id === b.assigned_to)?.name ?? t("batch.unassigned")],
              [t("batch.internal_notes"), b.internal_notes],
            ]} />
          </CardBody></Card>
        </div>
        <Card><CardHeader title={t("batch.history")} /><CardBody>
          <ol className="space-y-4">{events.data?.map((e) => (
            <li key={e.id} className="border-s-2 border-line ps-4">
              <div className="font-semibold">{e.event_type === "status" && e.to_status ? t(`batchStatus.${e.to_status}`) : t(`batch.event_${e.event_type}`)}</div>
              {e.event_type === "progress" && <div className="tabular text-[13px]">{t("batch.progressLine", { completed: formatNumber(e.completed_quantity ?? 0, locale), rejected: formatNumber(e.rejected_quantity ?? 0, locale) })}</div>}
              {e.note && <div className="text-[13px]">{e.note}</div>}
              <div className="text-xs text-ink-soft">{formatDateTime(e.created_at, locale, org.timezone)}{e.profiles?.full_name ? ` · ${e.profiles.full_name}` : ""}</div>
            </li>
          ))}</ol>
        </CardBody></Card>
      </div>
    </>
  );
}
