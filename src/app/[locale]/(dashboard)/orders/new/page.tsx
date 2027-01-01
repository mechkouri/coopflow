import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, LinkButton } from "@/components/shared/blocks";
import { Card } from "@/components/ui/card";
import { requireOrg } from "@/lib/auth/context";
import { uuid } from "@/lib/validations/common";
import { OrderForm } from "@/features/orders/order-form";
import { getOrderFormData } from "@/features/orders/queries";

export default async function NewOrderPage({ searchParams }: { searchParams: Promise<{ buyer?: string; from?: string }> }) {
  const { supabase, org, can } = await requireOrg();
  if (!can("orders.write")) notFound();
  const t = await getTranslations("order");
  const data = await getOrderFormData();
  const { buyer, from } = await searchParams;
  // "Order again": start from an earlier order of this cooperative. Discontinued products are left out.
  const source = from && uuid.safeParse(from).success
    ? (await supabase.from("orders").select("buyer_id, currency, delivery_terms, delivery_address, tax_label, tax_rate, order_items(product_id, quantity, unit_price, position)").eq("id", from).eq("organization_id", org.id).maybeSingle()).data
    : null;
  const repeated = (source?.order_items ?? []).sort((a, b) => a.position - b.position)
    .filter((i) => data.products.some((p) => p.id === i.product_id))
    .map((i) => ({ product_id: i.product_id, quantity: String(i.quantity), unit_price: String(i.unit_price) }));
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: org.timezone }).format(new Date());
  return (
    <>
      <PageHeader title={t("create")} breadcrumbs={[{ label: t("title"), href: "/orders" }, { label: t("create") }]} />
      {!data.buyers.length || !data.products.length ? (
        <Card><EmptyState title={t("needDataTitle")} description={t("needData")} action={<LinkButton href={data.buyers.length ? "/products/new" : "/buyers/new"}>{t("needDataAction")}</LinkButton>} /></Card>
      ) : (
        <OrderForm {...data} defaults={{
          buyer_id: data.buyers.find((b) => b.id === (source?.buyer_id ?? buyer))?.id ?? "", order_date: today, expected_delivery: "", currency: (source?.currency ?? org.currency) as "MAD",
          discount_amount: "0", tax_label: source?.tax_label ?? "", tax_rate: String(source?.tax_rate ?? 0), shipping_amount: "0", delivery_terms: source?.delivery_terms ?? "", delivery_address: source?.delivery_address ?? "", internal_notes: "", customer_notes: "",
          assigned_to: "", status: "draft", items: repeated.length ? repeated : [{ product_id: "", quantity: "", unit_price: "" }],
        }} />
      )}
    </>
  );
}
