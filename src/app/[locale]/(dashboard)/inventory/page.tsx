import { Download, History, Warehouse } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, LinkButton } from "@/components/shared/blocks";
import { DataTable } from "@/components/tables/data-table";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { buttonStyles } from "@/components/ui/button";
import { requireOrg } from "@/lib/auth/context";
import { formatDateTime, formatNumber } from "@/lib/formatters";
import { listParams, PAGE_SIZE, type SearchParams } from "@/lib/utils/query";
import { MovementDialog } from "@/features/inventory/forms";
import { getLocations } from "@/features/inventory/queries";
import { getProductOptions } from "@/features/products/queries";

export default async function InventoryPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const { supabase, org, can } = await requireOrg();
  const t = await getTranslations();
  const locale = await getLocale();
  const { page, q, sort, from, to, one } = listParams(await searchParams, ["name", "sku"], { column: "name", ascending: true });
  const locations = await getLocations();
  const location = locations.find((l) => l.id === one("location"));

  let query = supabase.from("products").select("id, name, sku, unit, low_stock_threshold, stock_levels(quantity, location_id)", { count: "exact" })
    .eq("organization_id", org.id).neq("status", "archived").order(sort.column, { ascending: sort.ascending }).range(from, to);
  if (q) query = query.or(`name.ilike.%${q}%,sku.ilike.%${q}%`);
  const [products, movements, options] = await Promise.all([
    query,
    supabase.from("inventory_movements").select("id, type, quantity, unit, note, created_at, products(name)").eq("organization_id", org.id).order("created_at", { ascending: false }).limit(8),
    getProductOptions(),
  ]);
  if (products.error) throw products.error;

  const rows = products.data.map((p) => {
    const total = p.stock_levels.reduce((a, s) => a + Math.round(s.quantity * 1000), 0) / 1000;
    const here = location ? p.stock_levels.find((s) => s.location_id === location.id)?.quantity ?? 0 : total;
    const health = total <= 0 ? "out" : total <= p.low_stock_threshold ? "low" : "healthy";
    return { id: p.id, href: `/products/${p.id}`, sku: p.sku, name: p.name, quantity: here, unit: t.has(`units.${p.unit}`) ? t(`units.${p.unit}`) : p.unit, health };
  });

  return (
    <>
      <PageHeader title={t("inventory.title")} description={t("inventory.subtitle")} actions={
        <>
          <a download href="/api/export/inventory" className={buttonStyles({ variant: "outline" })}><Download className="size-4" />CSV</a>
          <LinkButton href="/inventory/warehouses" variant="outline"><Warehouse className="size-4" />{t("inventory.locations")}</LinkButton>
          <LinkButton href="/inventory/movements" variant="outline"><History className="size-4" />{t("inventory.movements")}</LinkButton>
          {can("inventory.write") && <MovementDialog label={t("inventory.record")} locations={locations.map((l) => ({ value: l.id, label: l.name }))} products={options.map((p) => ({ value: p.id, label: `${p.name} (${p.sku})` }))} />}
        </>} />
      <div className="grid items-start gap-6 xl:grid-cols-[2.2fr_1fr]">
        <DataTable rows={rows} total={products.count ?? 0} page={page} pageSize={PAGE_SIZE} search={t("product.search")}
          filters={locations.length > 1 ? [{ param: "location", options: locations.map((l) => ({ value: l.id, label: l.name })) }] : undefined}
          columns={[
            { key: "name", header: t("product.name"), type: "title", href: "href", sort: "name" },
            { key: "sku", header: "SKU", type: "mono", sort: "sku" },
            { key: "health", header: t("inventory.health"), type: "status", statusNs: "health" },
            { key: "quantity", header: location ? t("inventory.onHandAt", { location: location.name }) : t("inventory.onHand"), type: "number", unit: "unit", align: "end" },
          ]}
          empty={{ title: t("product.emptyTitle"), description: t("product.emptyBody") }} />
        <Card><CardHeader title={t("inventory.recent")} /><CardBody className="space-y-3">
          {movements.data?.length ? movements.data.map((m) => (
            <div key={m.id} className={`rounded-lg border border-line p-3 ${m.type === "adjustment" ? "bg-terracotta-soft" : "bg-canvas"}`}>
              <div className="flex justify-between gap-2">
                <span className="tabular font-semibold"><bdi dir="ltr">{m.quantity > 0 ? "+" : ""}{formatNumber(m.quantity, locale)}</bdi> {t.has(`units.${m.unit}`) ? t(`units.${m.unit}`) : m.unit} · {m.products?.name}</span>
                <span className="text-xs text-ink-soft">{t(`movementType.${m.type}`)}</span>
              </div>
              <p className="text-[13px] text-ink-soft">{m.note ? `${m.note} · ` : ""}{formatDateTime(m.created_at, locale, org.timezone)}</p>
            </div>
          )) : <EmptyState icon={History} title={t("inventory.noMovements")} />}
        </CardBody></Card>
      </div>
    </>
  );
}
