import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/shared/page-header";
import { requireOrg } from "@/lib/auth/context";
import { uuid } from "@/lib/validations/common";
import { OrderForm } from "@/features/orders/order-form";
import { getOrderFormData } from "@/features/orders/queries";

export default async function EditOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, org, can } = await requireOrg();
  if (!can("orders.write") || !uuid.safeParse(id).success) notFound();
  const { data: o } = await supabase.from("orders").select("*, order_items(product_id, quantity, unit_price, position)").eq("id", id).eq("organization_id", org.id).maybeSingle();
  if (!o || (o.status !== "draft" && o.status !== "requested")) notFound();
  const t = await getTranslations("order");
  const data = await getOrderFormData();
  return (
    <>
      <PageHeader title={t("edit")} breadcrumbs={[{ label: t("title"), href: "/orders" }, { label: o.number, href: `/orders/${o.id}` }, { label: t("edit") }]} />
      <OrderForm id={o.id} {...data} defaults={{
        buyer_id: o.buyer_id, order_date: o.order_date, expected_delivery: o.expected_delivery ?? "", currency: o.currency as "MAD",
        discount_amount: String(o.discount_amount), tax_label: o.tax_label ?? "", tax_rate: String(o.tax_rate), shipping_amount: String(o.shipping_amount),
        delivery_terms: o.delivery_terms ?? "", delivery_address: o.delivery_address ?? "", internal_notes: o.internal_notes ?? "", customer_notes: o.customer_notes ?? "",
        assigned_to: o.assigned_to ?? "", status: o.status,
        items: [...o.order_items].sort((a, b) => a.position - b.position).map((i) => ({ product_id: i.product_id, quantity: String(i.quantity), unit_price: String(i.unit_price) })),
      }} />
    </>
  );
}
