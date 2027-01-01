import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, LinkButton } from "@/components/shared/blocks";
import { Card } from "@/components/ui/card";
import { requireOrg } from "@/lib/auth/context";
import { OrderForm } from "@/features/orders/order-form";
import { getOrderFormData } from "@/features/orders/queries";

export default async function NewOrderPage({ searchParams }: { searchParams: Promise<{ buyer?: string }> }) {
  const { org, can } = await requireOrg();
  if (!can("orders.write")) notFound();
  const t = await getTranslations("order");
  const data = await getOrderFormData();
  const { buyer } = await searchParams;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: org.timezone }).format(new Date());
  return (
    <>
      <PageHeader title={t("create")} breadcrumbs={[{ label: t("title"), href: "/orders" }, { label: t("create") }]} />
      {!data.buyers.length || !data.products.length ? (
        <Card><EmptyState title={t("needDataTitle")} description={t("needData")} action={<LinkButton href={data.buyers.length ? "/products/new" : "/buyers/new"}>{t("needDataAction")}</LinkButton>} /></Card>
      ) : (
        <OrderForm {...data} defaults={{
          buyer_id: data.buyers.some((b) => b.id === buyer) ? buyer! : "", order_date: today, expected_delivery: "", currency: org.currency as "MAD",
          discount_amount: "0", tax_label: "", tax_rate: "0", shipping_amount: "0", delivery_terms: "", delivery_address: "", internal_notes: "", customer_notes: "",
          assigned_to: "", status: "draft", items: [{ product_id: "", quantity: "", unit_price: "" }],
        }} />
      )}
    </>
  );
}
