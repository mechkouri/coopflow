import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/shared/page-header";
import { Details, LinkButton } from "@/components/shared/blocks";
import { ActionButton } from "@/components/shared/action-button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Pill, statusTone } from "@/components/ui/status";
import { requireOrg } from "@/lib/auth/context";
import { countryName, formatDateTime, formatNumber } from "@/lib/formatters";
import { uuid } from "@/lib/validations/common";
import { convertQuote, setQuoteStatus } from "@/features/orders/actions";

export default async function QuotationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  const { supabase, org, can } = await requireOrg();
  const t = await getTranslations();
  const locale = await getLocale();
  const { data: q } = await supabase.from("quote_requests").select("*, quote_request_items(id, quantity, products(name, sku, unit))").eq("id", id).eq("organization_id", org.id).maybeSingle();
  if (!q) notFound();
  const open = can("orders.write") && (q.status === "new" || q.status === "reviewing");
  return (
    <>
      <PageHeader title={q.company_name} description={formatDateTime(q.created_at, locale, org.timezone)}
        breadcrumbs={[{ label: t("quote.title"), href: "/orders/quotations" }, { label: q.company_name }]}
        actions={
          <>
            {q.order_id && <LinkButton href={`/orders/${q.order_id}`}>{t("quote.viewOrder")}</LinkButton>}
            {open && (
              <>
                {q.status === "new" && <ActionButton variant="outline" action={setQuoteStatus.bind(null, q.id, "reviewing")}>{t("quote.review")}</ActionButton>}
                <ActionButton variant="danger" confirm={{ title: t("quote.rejectTitle") }} action={setQuoteStatus.bind(null, q.id, "rejected")}>{t("quote.reject")}</ActionButton>
                <ActionButton variant="outline" action={setQuoteStatus.bind(null, q.id, "spam")}>{t("quoteStatus.spam")}</ActionButton>
                <ActionButton action={convertQuote.bind(null, q.id)} redirectTo="/orders/:id">{t("quote.convert")}</ActionButton>
              </>
            )}
          </>} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card><CardHeader title={t("buyer.contact")} action={<Pill tone={statusTone[q.status]}>{t(`quoteStatus.${q.status}`)}</Pill>} /><CardBody>
          <Details items={[[t("buyer.contact_name"), q.contact_name], [t("buyer.email"), q.email], [t("buyer.phone"), q.phone], [t("buyer.country"), countryName(q.country, locale)], [t("quote.message"), q.message]]} />
        </CardBody></Card>
        <Card><CardHeader title={t("order.items")} /><CardBody>
          <ul className="divide-y divide-line">{q.quote_request_items.map((i) => (
            <li key={i.id} className="flex justify-between gap-3 py-2.5">
              <span className="font-medium">{i.products?.name}</span>
              <span className="tabular">{formatNumber(i.quantity, locale)} {i.products && (t.has(`units.${i.products.unit}`) ? t(`units.${i.products.unit}`) : i.products.unit)}</span>
            </li>
          ))}</ul>
        </CardBody></Card>
      </div>
    </>
  );
}
