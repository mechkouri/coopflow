import { notFound } from "next/navigation";
import { Factory, MessageCircle, Pencil, Printer, RotateCcw, X } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/shared/page-header";
import { Details, LinkButton } from "@/components/shared/blocks";
import { ActionButton } from "@/components/shared/action-button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Pill, statusTone } from "@/components/ui/status";
import { requireOrg } from "@/lib/auth/context";
import { formatDate, formatDateTime, formatMoney } from "@/lib/formatters";
import { buttonStyles } from "@/components/ui/button";
import { whatsappLink } from "@/lib/utils/whatsapp";
import { uuid } from "@/lib/validations/common";
import { nextOrderStep, orderTransitions } from "@/lib/validations/options";
import { OrderProgress } from "@/features/orders/summary";
import { Link } from "@/lib/i18n/routing";
import { PaymentsCard } from "@/features/money/payments-card";
import { linkBatch, setOrderStatus } from "@/features/orders/actions";
import { getMembers } from "@/features/orders/queries";
import { OrderLines } from "@/features/orders/summary";

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  const { supabase, org, can } = await requireOrg();
  const t = await getTranslations();
  const locale = await getLocale();
  const { data: o } = await supabase.from("orders").select("*, buyers(id, company_name, contact_name, email, city, phone, country), order_items(*)").eq("id", id).eq("organization_id", org.id).maybeSingle();
  if (!o) notFound();
  const [history, links, batches, members] = await Promise.all([
    supabase.from("order_status_history").select("id, to_status, note, created_at, profiles(full_name)").eq("order_id", o.id).order("created_at"),
    supabase.from("order_batch_links").select("batch_id, production_batches(number, status)").eq("order_id", o.id),
    supabase.from("production_batches").select("id, number").eq("organization_id", org.id).neq("status", "cancelled").order("created_at", { ascending: false }).limit(20),
    getMembers(),
  ]);
  const write = can("orders.write");
  const linked = new Set((links.data ?? []).map((l) => l.batch_id));
  const canLink = write || can("production.write");

  return (
    <>
      <PageHeader title={`${o.number}`} description={o.buyers?.company_name} breadcrumbs={[{ label: t("order.title"), href: "/orders" }, { label: o.number }]} actions={
        <>
          {write && <LinkButton href={`/orders/new?from=${o.id}`} variant="outline"><RotateCcw className="size-4" />{t("order.reorder")}</LinkButton>}
          <a target="_blank" rel="noreferrer" className={buttonStyles({ variant: "outline" })}
            href={whatsappLink(t("order.whatsappText", { number: o.number, total: formatMoney(o.total, o.currency, locale), status: t(`orderStatus.${o.status}`) }), o.buyers?.phone, o.buyers?.country)}>
            <MessageCircle className="size-4" />{t("share.whatsapp")}
          </a>
          <LinkButton href={`/orders/${o.id}/print`} variant="outline"><Printer className="size-4" />{t("order.summary")}</LinkButton>
          {write && (o.status === "draft" || o.status === "requested") && <LinkButton href={`/orders/${o.id}/edit`} variant="outline"><Pencil className="size-4" />{t("common.edit")}</LinkButton>}
          {write && [...orderTransitions[o.status]].sort((a, b) => Number(b === nextOrderStep[o.status]) - Number(a === nextOrderStep[o.status])).map((next) => (
            <ActionButton key={next} variant={next === "cancelled" ? "danger" : next === nextOrderStep[o.status] ? "primary" : "outline"} action={setOrderStatus.bind(null, o.id, next)}
              confirm={next === "cancelled" || next === "shipped" ? { title: t(`order.action_${next}`), description: t(`order.confirm_${next}`) } : undefined}>
              {t(`order.action_${next}`)}
            </ActionButton>
          ))}
        </>} />
      <OrderProgress status={o.status} />
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          <Card><CardHeader title={t("order.items")} action={<Pill tone={statusTone[o.status]}>{t(`orderStatus.${o.status}`)}</Pill>} /><CardBody><OrderLines order={o} /></CardBody></Card>
          <Card><CardHeader title={t("order.details")} /><CardBody>
            <Details items={[
              [t("order.buyer_id"), <Link key="b" href={`/buyers/${o.buyers?.id}`} className="text-primary">{o.buyers?.company_name}</Link>],
              [t("buyer.contact_name"), [o.buyers?.contact_name, o.buyers?.email, o.buyers?.city].filter(Boolean).join(" · ")],
              [t("order.order_date"), formatDate(o.order_date, locale, org.date_format)], [t("order.expected_delivery"), formatDate(o.expected_delivery, locale, org.date_format)],
              [t("order.assigned_to"), members.find((m) => m.id === o.assigned_to)?.name ?? t("order.unassigned")], [t("order.source"), t(`order.source_${o.source}`)],
              [t("order.delivery_terms"), o.delivery_terms], [t("order.delivery_address"), o.delivery_address],
              [t("order.customer_notes"), o.customer_notes], [t("order.internal_notes"), o.internal_notes],
            ]} />
          </CardBody></Card>
        </div>
        <div className="space-y-6">
          {!["draft", "requested", "cancelled"].includes(o.status) && <PaymentsCard orderId={o.id} total={o.total} currency={o.currency} />}
          <Card><CardHeader title={t("order.timeline")} /><CardBody>
            <ol className="space-y-4">{history.data?.map((h) => (
              <li key={h.id} className="relative border-s-2 border-line ps-4">
                <span className="absolute -start-[5px] top-1.5 size-2 rounded-full bg-primary" />
                <div className="font-semibold">{t(`orderStatus.${h.to_status}`)}</div>
                <div className="text-xs text-ink-soft">{formatDateTime(h.created_at, locale, org.timezone)}{h.profiles?.full_name ? ` · ${h.profiles.full_name}` : ""}</div>
              </li>
            ))}</ol>
          </CardBody></Card>
          <Card><CardHeader title={t("order.batches")} /><CardBody className="space-y-2">
            {links.data?.map((l) => (
              <div key={l.batch_id} className="flex items-center justify-between gap-2">
                <Link href={`/production/${l.batch_id}`} className="font-mono text-xs text-primary" dir="ltr">{l.production_batches?.number}</Link>
                <Pill tone={statusTone[l.production_batches!.status]}>{t(`batchStatus.${l.production_batches!.status}`)}</Pill>
                {canLink && <ActionButton size="icon" variant="ghost" action={linkBatch.bind(null, o.id, l.batch_id, false)}><X className="size-4" /><span className="sr-only">{t("order.unlinkBatch")}</span></ActionButton>}
              </div>
            ))}
            {!links.data?.length && <p className="text-ink-soft">{t("order.noBatches")}</p>}
            {canLink && (batches.data ?? []).some((b) => !linked.has(b.id)) && (
              <details className="pt-2">
                <summary className="cursor-pointer text-[13px] font-medium text-primary">{t("order.linkBatch")}</summary>
                <div className="mt-2 flex flex-wrap gap-2">{batches.data!.filter((b) => !linked.has(b.id)).map((b) => (
                  <ActionButton key={b.id} size="sm" variant="outline" action={linkBatch.bind(null, o.id, b.id, true)}><Factory className="size-3" /><span dir="ltr">{b.number}</span></ActionButton>
                ))}</div>
              </details>
            )}
          </CardBody></Card>
        </div>
      </div>
    </>
  );
}
