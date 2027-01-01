import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardBody } from "@/components/ui/card";
import { requireOrg } from "@/lib/auth/context";
import { ProductForm } from "@/features/products/forms";
import { getCategories } from "@/features/products/queries";
import { emptyProduct } from "@/features/products/schemas";

export default async function NewProductPage() {
  const { org, can } = await requireOrg();
  if (!can("products.write")) notFound();
  const t = await getTranslations("product");
  return (
    <>
      <PageHeader title={t("create")} breadcrumbs={[{ label: t("title"), href: "/products" }, { label: t("create") }]} />
      <Card><CardBody><ProductForm defaults={emptyProduct(org.currency)} categories={await getCategories()} /></CardBody></Card>
    </>
  );
}
