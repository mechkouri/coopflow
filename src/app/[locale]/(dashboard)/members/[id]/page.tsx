import { notFound } from "next/navigation";
import { MessageCircle, Pencil, X } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, StatCard } from "@/components/shared/blocks";
import { ActionButton } from "@/components/shared/action-button";
import { PrintButton } from "@/components/shared/print-button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Pill } from "@/components/ui/status";
import { buttonStyles } from "@/components/ui/button";
import { requireOrg } from "@/lib/auth/context";
import { formatDate, formatMoney, formatNumber } from "@/lib/formatters";
import { uuid } from "@/lib/validations/common";
import { allRows } from "@/lib/utils/all-rows";
import { sumByCurrency } from "@/lib/utils/sum";
import { whatsappLink } from "@/lib/utils/whatsapp";
import { voidEntry } from "@/features/members/actions";
import { DeliveryForm, MemberForm, MemberPaymentForm } from "@/features/members/forms";

export default async function MemberPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, org, can } = await requireOrg();
  if (!can("deliveries.write") || !uuid.safeParse(id).success) notFound();
  const t = await getTranslations("members");
  const locale = await getLocale();
  const { data: m } = await supabase.from("members").select("*").eq("id", id).eq("organization_id", org.id).maybeSingle();
  if (!m) notFound();
  // Row level security returns only deliveries to the inventory role.
  const entries = await allRows((a, b) => supabase.from("member_entries").select("id, kind, entry_date, material, quantity, unit, unit_price, amount, currency, note, voided_at")
    .eq("organization_id", org.id).eq("member_id", m.id).order("entry_date", { ascending: false }).order("created_at", { ascending: false }).order("id").range(a, b));
  const money = can("members.write");
  const live = entries.filter((e) => !e.voided_at);
  const total = (kind: "delivery" | "payment") => sumByCurrency(live.filter((e) => e.kind === kind).map((e) => ({ currency: e.currency, value: e.amount })));
  const balance = sumByCurrency(live.map((e) => ({ currency: e.currency, value: e.kind === "delivery" ? e.amount : -e.amount })));
  const show = (rows: { currency: string; total: number }[]) => rows.map((s) => formatMoney(s.total, s.currency, locale)).join(" · ") || formatMoney(0, org.currency, locale);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: org.timezone }).format(new Date());

  return (
    <>
      <PageHeader title={m.full_name} description={[m.village, m.phone].filter(Boolean).join(" · ")} breadcrumbs={[{ label: t("title"), href: "/members" }, { label: m.full_name }]}
        actions={money && (
          <>
            <a className={buttonStyles({ variant: "outline" })} target="_blank" rel="noreferrer"
              href={whatsappLink(t("statementText", { name: m.full_name, org: org.name, delivered: show(total("delivery")), paid: show(total("payment")), balance: show(balance) }), m.phone, "MA")}>
              <MessageCircle className="size-4" />{t("sendStatement")}
            </a>
            <PrintButton />
          </>
        )} />
      {money && (
        <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 max-sm:*:last:col-span-2">
          <StatCard label={t("delivered")} value={show(total("delivery"))} />
          <StatCard label={t("paid")} value={show(total("payment"))} />
          <StatCard label={t("owed")} value={show(balance)} accent />
        </div>
      )}
      <div className="no-print mb-6 grid gap-6 lg:grid-cols-2">
        <Card><CardHeader title={t("addDelivery")} /><CardBody><DeliveryForm memberId={m.id} today={today} currency={org.currency} /></CardBody></Card>
        {money && <Card><CardHeader title={t("addPayment")} description={t("paymentNote")} /><CardBody><MemberPaymentForm memberId={m.id} today={today} currency={org.currency} /></CardBody></Card>}
      </div>
      <Card>
        <CardHeader title={t("history")} />
        <CardBody>
          {!entries.length ? <EmptyState title={t("noEntries")} /> : (
            <ul className="divide-y divide-line">
              {entries.map((e) => (
                <li key={e.id} className={`flex flex-wrap items-center gap-3 py-3 ${e.voided_at ? "text-ink-soft line-through print:hidden" : ""}`}>
                  <span className="w-28 text-[13px] text-ink-soft">{formatDate(e.entry_date, locale, org.date_format)}</span>
                  <span className="min-w-40 flex-1">
                    <span className="font-medium">{e.kind === "delivery" ? <bdi>{e.material}</bdi> : t("payment")}</span>
                    {e.kind === "delivery" && <span className="text-[13px] text-ink-soft"> · {formatNumber(e.quantity!, locale)} <bdi>{e.unit}</bdi> × {formatMoney(e.unit_price!, e.currency, locale)}</span>}
                    {e.note && <span className="block text-xs text-ink-soft"><bdi>{e.note}</bdi></span>}
                  </span>
                  {e.voided_at && <Pill>{t("voided")}</Pill>}
                  <span className={`tabular font-semibold ${e.kind === "payment" ? "text-primary" : ""}`}>{e.kind === "payment" ? "− " : ""}{formatMoney(e.amount, e.currency, locale)}</span>
                  {money && !e.voided_at && (
                    <span className="no-print"><ActionButton size="icon" variant="ghost" confirm={{ title: t("voidTitle"), description: t("voidBody") }} action={voidEntry.bind(null, e.id)}>
                      <X className="size-4" /><span className="sr-only">{t("voidTitle")}</span>
                    </ActionButton></span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>
      {money && (
        <details className="no-print mt-6">
          <summary className="flex w-fit cursor-pointer items-center gap-2 font-medium text-primary"><Pencil className="size-4" />{t("edit")}</summary>
          <Card className="mt-3"><CardBody><MemberForm id={m.id} defaults={{ full_name: m.full_name, phone: m.phone ?? "", village: m.village ?? "", joined_on: m.joined_on ?? "", notes: m.notes ?? "" }} /></CardBody></Card>
        </details>
      )}
    </>
  );
}
