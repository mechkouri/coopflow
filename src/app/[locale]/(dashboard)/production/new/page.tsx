import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardBody } from "@/components/ui/card";
import { requireOrg } from "@/lib/auth/context";
import { BatchForm } from "@/features/production/forms";
import { getBatchFormData } from "@/features/production/queries";
import { emptyBatch } from "@/features/production/schemas";

export default async function NewBatchPage() {
  const { can } = await requireOrg();
  if (!can("production.write")) notFound();
  const t = await getTranslations("batch");
  return (
    <>
      <PageHeader title={t("create")} breadcrumbs={[{ label: t("title"), href: "/production" }, { label: t("create") }]} />
      <Card><CardBody><BatchForm defaults={emptyBatch} {...await getBatchFormData()} /></CardBody></Card>
    </>
  );
}
