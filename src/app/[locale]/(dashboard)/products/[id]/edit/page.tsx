import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardBody } from "@/components/ui/card";
import { requireOrg } from "@/lib/auth/context";
import { ProductForm } from "@/features/products/forms";
import { getCategories } from "@/features/products/queries";
import { formatSpecs } from "@/features/products/schemas";
import { fromTranslations } from "@/lib/utils/translate";

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, org, can } = await requireOrg();
  const t = await getTranslations("product");
  const { data: p } = await supabase.from("products").select("*").eq("id", id).eq("organization_id", org.id).maybeSingle();
  if (!p || !can("products.write")) notFound();
  const defaults = {
    name: p.name, sku: p.sku, category_id: p.category_id ?? "", unit: p.unit, short_description: p.short_description ?? "", description: p.description ?? "",
    wholesale_price: String(p.wholesale_price), currency: p.currency, moq: String(p.moq), lead_time_days: String(p.lead_time_days),
    low_stock_threshold: String(p.low_stock_threshold), status: p.status, is_public: p.is_public, origin: p.origin ?? "", specifications: formatSpecs(p.specifications), ...fromTranslations(p.translations),
  };
  return (
    <>
      <PageHeader title={t("edit")} breadcrumbs={[{ label: t("title"), href: "/products" }, { label: p.name, href: `/products/${p.id}` }, { label: t("edit") }]} />
      <Card><CardBody><ProductForm id={p.id} defaults={defaults} categories={await getCategories()} /></CardBody></Card>
    </>
  );
}
