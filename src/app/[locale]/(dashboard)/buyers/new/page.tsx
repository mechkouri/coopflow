import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardBody } from "@/components/ui/card";
import { requireOrg } from "@/lib/auth/context";
import { BuyerForm } from "@/features/buyers/forms";
import { emptyBuyer } from "@/features/buyers/schemas";

export default async function NewBuyerPage() {
  const { can } = await requireOrg();
  if (!can("buyers.write")) notFound();
  const t = await getTranslations("buyer");
  return (
    <>
      <PageHeader title={t("create")} breadcrumbs={[{ label: t("title"), href: "/buyers" }, { label: t("create") }]} />
      <Card><CardBody><BuyerForm defaults={emptyBuyer} /></CardBody></Card>
    </>
  );
}
