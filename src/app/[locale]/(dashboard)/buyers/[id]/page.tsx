import { notFound } from "next/navigation";
import { Archive, ArchiveRestore, Pencil, Plus } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/shared/page-header";
import { Details, EmptyState, LinkButton } from "@/components/shared/blocks";
import { ActionButton } from "@/components/shared/action-button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Pill, statusTone } from "@/components/ui/status";
import { requireOrg } from "@/lib/auth/context";
import { countryName, formatDate, formatDateTime, formatMoney } from "@/lib/formatters";
import { uuid } from "@/lib/validations/common";
import { Link } from "@/lib/i18n/routing";
import { setBuyerArchived } from "@/features/buyers/actions";
import { NoteForm } from "@/features/buyers/forms";

export default async function BuyerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  const { supabase, org, can } = await requireOrg();
  const t = await getTranslations();
  const locale = await getLocale();
  const { data: b } = await supabase.from("buyers").select("*").eq("id", id).eq("organization_id", org.id).maybeSingle();
  if (!b) notFound();
  const [orders, notes] = await Promise.all([
    supabase.from("orders").select("id, number, status, order_date, total, currency, confirmed_at").eq("buyer_id", b.id).order("order_date", { ascending: false }),
    supabase.from("buyer_notes").select("id, body, created_at, profiles(full_name)").eq("buyer_id", b.id).order("created_at", { ascending: false }),
  ]);
  const confirmed: Record<string, number> = {};
  for (const o of orders.data ?? []) {
    // summed in integer cents, per currency
    if (o.confirmed_at && o.status !== "cancelled") confirmed[o.currency] = (confirmed[o.currency] ?? 0) + Math.round(o.total * 100);
  }
  const activity = [
    ...(orders.data ?? []).map((o) => ({ at: o.order_date, text: t("buyer.activityOrder", { number: o.number }), href: `/orders/${o.id}` })),
    ...(notes.data ?? []).map((n) => ({ at: n.created_at, text: t("buyer.activityNote"), href: "" })),
    { at: b.created_at, text: t("buyer.activityCreated"), href: "" },
  ].sort((a, z) => z.at.localeCompare(a.at)).slice(0, 10);
  const write = can("buyers.write");

  return (
    <>
      <PageHeader title={b.company_name} description={t(`buyerTypes.${b.buyer_type}`)} breadcrumbs={[{ label: t("buyer.title"), href: "/buyers" }, { label: b.company_name }]} actions={write && (
        <>
          <LinkButton href={`/buyers/${b.id}/edit`} variant="outline"><Pencil className="size-4" />{t("common.edit")}</LinkButton>
          <ActionButton variant="outline" confirm={b.archived_at ? undefined : { title: t("buyer.archiveTitle"), description: t("buyer.archiveBody") }} action={setBuyerArchived.bind(null, b.id, !b.archived_at)}>
            {b.archived_at ? <ArchiveRestore className="size-4" /> : <Archive className="size-4" />}{b.archived_at ? t("product.restore") : t("product.archive")}
          </ActionButton>
          {can("orders.write") && !b.archived_at && <LinkButton href={`/orders/new?buyer=${b.id}`}><Plus className="size-4" />{t("order.create")}</LinkButton>}
        </>
      )} />
      <div className="grid gap-6 lg:grid-cols-[1fr_1.3fr]">
        <div className="space-y-6">
          <Card><CardHeader title={t("buyer.contact")} /><CardBody>
            <Details items={[
              [t("buyer.contact_name"), b.contact_name], [t("buyer.email"), b.email && <a key="e" className="text-primary" href={`mailto:${b.email}`}>{b.email}</a>],
              [t("buyer.phone"), b.phone && <span key="p" dir="ltr">{b.phone}</span>], [t("buyer.website"), b.website && <a key="w" className="text-primary" href={b.website} target="_blank" rel="noreferrer noopener">{b.website}</a>],
              [t("buyer.country"), countryName(b.country, locale)], [t("buyer.city"), b.city], [t("buyer.address"), b.address], [t("buyer.category"), b.category],
              [t("buyer.tags"), b.tags.length ? <span key="t" className="flex flex-wrap gap-1">{b.tags.map((tag) => <Pill key={tag}>{tag}</Pill>)}</span> : null],
              [t("buyer.created"), formatDate(b.created_at, locale)],
              [t("buyer.confirmedValue"), Object.entries(confirmed).map(([c, v]) => formatMoney(v / 100, c, locale)).join(" · ")],
              [t("buyer.notes"), b.notes],
            ]} />
          </CardBody></Card>
          <Card><CardHeader title={t("buyer.activity")} /><CardBody>
            <ul className="space-y-3">{activity.map((a, i) => (
              <li key={i} className="border-s-2 border-line ps-3">
                {a.href ? <Link href={a.href} className="font-medium hover:text-primary">{a.text}</Link> : <span className="font-medium">{a.text}</span>}
                <div className="text-xs text-ink-soft">{formatDate(a.at, locale)}</div>
              </li>
            ))}</ul>
          </CardBody></Card>
        </div>
        <div className="space-y-6">
          <Card><CardHeader title={t("buyer.orderHistory")} /><CardBody>
            {orders.data?.length ? (
              <ul className="divide-y divide-line">{orders.data.map((o) => (
                <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <Link href={`/orders/${o.id}`} className="font-mono text-xs font-medium hover:text-primary" dir="ltr">{o.number}</Link>
                  <span className="text-[13px] text-ink-soft">{formatDate(o.order_date, locale)}</span>
                  <Pill tone={statusTone[o.status]}>{t(`orderStatus.${o.status}`)}</Pill>
                  <span className="tabular font-semibold">{formatMoney(o.total, o.currency, locale)}</span>
                </li>
              ))}</ul>
            ) : <EmptyState title={t("order.emptyTitle")} />}
          </CardBody></Card>
          <Card><CardHeader title={t("buyer.internalNotes")} /><CardBody className="space-y-4">
            {write && <NoteForm buyerId={b.id} />}
            {notes.data?.map((n) => (
              <article key={n.id} className="rounded-lg bg-canvas p-3">
                <p className="whitespace-pre-line">{n.body}</p>
                <p className="mt-1 text-xs text-ink-soft">{n.profiles?.full_name} · {formatDateTime(n.created_at, locale, org.timezone)}</p>
              </article>
            ))}
          </CardBody></Card>
        </div>
      </div>
    </>
  );
}
