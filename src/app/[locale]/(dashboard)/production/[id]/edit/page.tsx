import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardBody } from "@/components/ui/card";
import { requireOrg } from "@/lib/auth/context";
import { uuid } from "@/lib/validations/common";
import { BatchForm } from "@/features/production/forms";
import { getBatchFormData } from "@/features/production/queries";

export default async function EditBatchPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, org, can } = await requireOrg();
  if (!can("production.write") || !uuid.safeParse(id).success) notFound();
  const { data: b } = await supabase.from("production_batches").select("*").eq("id", id).eq("organization_id", org.id).maybeSingle();
  if (!b || b.status === "completed" || b.status === "cancelled") notFound();
  const t = await getTranslations("batch");
  return (
    <>
      <PageHeader title={t("edit")} breadcrumbs={[{ label: t("title"), href: "/production" }, { label: b.number, href: `/production/${b.id}` }, { label: t("edit") }]} />
      <Card><CardBody><BatchForm id={b.id} {...await getBatchFormData()} defaults={{
        product_id: b.product_id, planned_quantity: String(b.planned_quantity), target_quantity: String(b.target_quantity),
        start_date: b.start_date ?? "", expected_date: b.expected_date ?? "", assigned_to: b.assigned_to ?? "", order_id: "", internal_notes: b.internal_notes ?? "",
      }} /></CardBody></Card>
    </>
  );
}
