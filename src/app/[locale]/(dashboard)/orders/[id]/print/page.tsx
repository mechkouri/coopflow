import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/shared/page-header";
import { PrintButton } from "@/components/shared/print-button";
import { Details } from "@/components/shared/blocks";
import { Card, CardBody } from "@/components/ui/card";
import { requireOrg } from "@/lib/auth/context";
import { countryName, formatDate } from "@/lib/formatters";
import { uuid } from "@/lib/validations/common";
import { OrderLines } from "@/features/orders/summary";

export default async function OrderSummaryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  const { supabase, org } = await requireOrg();
  const t = await getTranslations();
  const locale = await getLocale();
  const { data: o } = await supabase.from("orders").select("*, buyers(company_name, contact_name, email, address, city, country), order_items(*)").eq("id", id).eq("organization_id", org.id).maybeSingle();
  if (!o) notFound();
  const quotation = o.status === "draft" || o.status === "requested";
  const title = `${quotation ? t("order.quotationTitle") : t("order.summaryTitle")} ${o.number}`;
  return (
    <>
      <PageHeader title={title} description={`${org.name} · ${[org.city, countryName(org.country, locale)].filter(Boolean).join(", ")}`} actions={<PrintButton />} />
      <Card><CardBody className="space-y-6">
        <Details items={[
          [t("order.buyer_id"), [o.buyers?.company_name, o.buyers?.contact_name, o.buyers?.email, o.buyers?.address, o.buyers?.city, o.buyers?.country && countryName(o.buyers.country, locale)].filter(Boolean).join("\n")],
          [t("order.order_date"), formatDate(o.order_date, locale, org.date_format)],
          [t("order.delivery_terms"), o.delivery_terms], [t("order.delivery_address"), o.delivery_address], [t("order.customer_notes"), o.customer_notes],
        ]} />
        <OrderLines order={o} />
        <p className="border-t border-line pt-3 text-xs text-ink-soft">{t("order.notInvoice")}</p>
      </CardBody></Card>
    </>
  );
}
