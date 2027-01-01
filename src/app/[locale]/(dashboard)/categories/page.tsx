import { Tags, Trash2 } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/blocks";
import { ActionButton } from "@/components/shared/action-button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { requireOrg } from "@/lib/auth/context";
import { deleteCategory } from "@/features/products/actions";
import { CategoryForm } from "@/features/products/forms";
import { getCategories } from "@/features/products/queries";

export default async function CategoriesPage() {
  const { can } = await requireOrg();
  const t = await getTranslations();
  const categories = await getCategories();
  const write = can("products.write");
  return (
    <>
      <PageHeader title={t("category.title")} breadcrumbs={[{ label: t("product.title"), href: "/products" }, { label: t("category.title") }]} />
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card>
          {categories.length === 0 ? <EmptyState icon={Tags} title={t("category.emptyTitle")} /> : (
            <ul className="divide-y divide-line">
              {categories.map((c) => (
                <li key={c.id} className="p-4">
                  {write ? (
                    <details>
                      <summary className="cursor-pointer font-semibold">{c.name}</summary>
                      <div className="mt-3 space-y-2">
                        <CategoryForm id={c.id} defaults={{ name: c.name, description: c.description ?? "" }} />
                        <ActionButton variant="danger" size="sm" confirm={{ title: t("category.deleteTitle"), description: t("category.deleteBody") }} action={deleteCategory.bind(null, c.id)}><Trash2 className="size-4" />{t("common.delete")}</ActionButton>
                      </div>
                    </details>
                  ) : <span className="font-semibold">{c.name}</span>}
                </li>
              ))}
            </ul>
          )}
        </Card>
        {write && <Card><CardHeader title={t("category.add")} /><CardBody><CategoryForm /></CardBody></Card>}
      </div>
    </>
  );
}
