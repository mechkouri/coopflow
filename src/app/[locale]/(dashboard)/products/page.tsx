import { Package, Plus, Tags } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { DataTable } from "@/components/tables/data-table";
import { PageHeader } from "@/components/shared/page-header";
import { LinkButton } from "@/components/shared/blocks";
import { requireOrg } from "@/lib/auth/context";
import { listParams, PAGE_SIZE, type SearchParams } from "@/lib/utils/query";
import { mediaUrl } from "@/lib/utils/storage";
import { productStatuses } from "@/lib/validations/options";
import { getCategories } from "@/features/products/queries";

export default async function ProductsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const { supabase, org, can } = await requireOrg();
  const t = await getTranslations();
  const { page, q, sort, from, to, one } = listParams(await searchParams, ["name", "sku", "wholesale_price", "created_at"], { column: "name", ascending: true });
  const categories = await getCategories();

  let query = supabase.from("products").select("id, name, sku, unit, wholesale_price, currency, moq, status, category_id, product_images(path, position)", { count: "exact" })
    .eq("organization_id", org.id).order(sort.column, { ascending: sort.ascending }).range(from, to);
  const status = productStatuses.find((s) => s === one("status"));
  query = status ? query.eq("status", status) : query.neq("status", "archived");
  if (categories.some((c) => c.id === one("category"))) query = query.eq("category_id", one("category"));
  if (q) query = query.or(`name.ilike.%${q}%,sku.ilike.%${q}%`);
  const { data, count, error } = await query;
  if (error) throw error;

  const ids = data.map((p) => p.id);
  const stock = ids.length ? (await supabase.from("product_stock").select("product_id, quantity, is_low").in("product_id", ids)).data ?? [] : [];
  const rows = data.map((p) => {
    const level = stock.find((s) => s.product_id === p.id);
    const category = categories.find((c) => c.id === p.category_id)?.name ?? t("product.noCategory");
    return {
      id: p.id, href: `/products/${p.id}`, name: p.name, sku: p.sku, status: p.status,
      image: mediaUrl([...p.product_images].sort((a, b) => a.position - b.position)[0]?.path),
      meta: `${category} · ${t("product.moqShort")} ${p.moq} ${t.has(`units.${p.unit}`) ? t(`units.${p.unit}`) : p.unit}`,
      stock: level?.quantity ?? 0, unit: t.has(`units.${p.unit}`) ? t(`units.${p.unit}`) : p.unit,
      price: p.wholesale_price, currency: p.currency,
    };
  });

  return (
    <>
      <PageHeader title={t("product.title")} description={t("product.subtitle")} actions={
        <>
          <LinkButton href="/categories" variant="outline"><Tags className="size-4" />{t("category.title")}</LinkButton>
          {can("products.write") && <LinkButton href="/products/new"><Plus className="size-4" />{t("product.create")}</LinkButton>}
        </>} />
      <DataTable rows={rows} total={count ?? 0} page={page} pageSize={PAGE_SIZE} search={t("product.search")}
        filters={[
          { param: "category", options: categories.map((c) => ({ value: c.id, label: c.name })) },
          { param: "status", options: productStatuses.map((s) => ({ value: s, label: t(`productStatus.${s}`) })) },
        ]}
        columns={[
          { key: "name", header: t("product.name"), type: "title", sub: "meta", image: "image", href: "href", sort: "name" },
          { key: "sku", header: "SKU", type: "mono", sort: "sku" },
          { key: "stock", header: t("product.stock"), type: "number", unit: "unit" },
          { key: "status", header: t("common.status"), type: "status", statusNs: "productStatus" },
          { key: "price", header: t("product.wholesale_price"), type: "money", currency: "currency", align: "end", sort: "wholesale_price" },
        ]}
        empty={{ title: t("product.emptyTitle"), description: t("product.emptyBody"), action: can("products.write") ? <LinkButton href="/products/new"><Package className="size-4" />{t("product.create")}</LinkButton> : undefined }} />
    </>
  );
}
