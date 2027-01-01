import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardBody } from "@/components/ui/card";
import { requireOrg } from "@/lib/auth/context";
import { BatchForm } from "@/features/production/forms";
import { getBatchFormData } from "@/features/production/queries";
import { emptyBatch } from "@/features/production/schemas";

export default async function NewBatchPage({ searchParams }: { searchParams: Promise<{ product?: string; qty?: string }> }) {
  const { can } = await requireOrg();
  if (!can("production.write")) notFound();
  const t = await getTranslations("batch");
  const data = await getBatchFormData();
  // The planner links here with a product and quantity filled in.
  const { product, qty } = await searchParams;
  const quantity = /^\d{1,9}(\.\d{1,3})?$/.test(qty ?? "") ? qty! : "";
  const defaults = data.products.some((p) => p.value === product) ? { ...emptyBatch, product_id: product!, planned_quantity: quantity, target_quantity: quantity } : emptyBatch;
  return (
    <>
      <PageHeader title={t("create")} breadcrumbs={[{ label: t("title"), href: "/production" }, { label: t("create") }]} />
      <Card><CardBody><BatchForm defaults={defaults} {...data} /></CardBody></Card>
    </>
  );
}
