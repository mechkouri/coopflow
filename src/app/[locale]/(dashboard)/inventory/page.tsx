import { Download, History, Package, PackageX, TriangleAlert, Warehouse } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, LinkButton, StatCard } from "@/components/shared/blocks";
import { DataTable } from "@/components/tables/data-table";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { buttonStyles } from "@/components/ui/button";
import { Link } from "@/lib/i18n/routing";
import { uuid } from "@/lib/validations/common";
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
  const { page, q, sort, from, to, one } = listParams(await searchParams, ["name", "sku", "quantity", "days_left"], { column: "name", ascending: true });
  const locations = await getLocations();
  const location = locations.find((l) => l.id === one("location"));
  const level = (["low", "out"] as const).find((v) => v === one("level"));
  const record = uuid.safeParse(one("record")).data;

  const stock = () => supabase.from("product_stock_health").select("product_id, name, sku, unit, quantity, level, days_left", { count: "exact" }).eq("organization_id", org.id);
  let query = stock().order(sort.column, { ascending: sort.ascending, nullsFirst: false }).range(from, to);
  if (q) query = query.or(`name.ilike.%${q}%,sku.ilike.%${q}%`);
  if (level) query = query.eq("level", level);
  const count = (v?: string) => {
    const c = supabase.from("product_stock_health").select("product_id", { count: "exact", head: true }).eq("organization_id", org.id);
    return v ? c.eq("level", v) : c;
  };
  const [products, movements, options, all, low, out] = await Promise.all([
    query,
    supabase.from("inventory_movements").select("id, type, quantity, unit, note, created_at, products(name)").eq("organization_id", org.id).order("created_at", { ascending: false }).limit(8),
    getProductOptions(),
    count(), count("low"), count("out"),
  ]);
  if (products.error) throw products.error;

  // the level and days of stock left are for all warehouses together; only the quantity follows the filter
  const here = new Map<string, number>();
  if (location && products.data.length) {
    const levels = await supabase.from("stock_levels").select("product_id, quantity").eq("location_id", location.id).in("product_id", products.data.map((p) => p.product_id));
    if (levels.error) throw levels.error;
    levels.data.forEach((l) => here.set(l.product_id, l.quantity));
  }
  const writable = can("inventory.write");
  const rows = products.data.map((p) => ({
    id: p.product_id, href: `/products/${p.product_id}`, sku: p.sku, name: p.name, health: p.level, days: p.days_left,
    quantity: location ? here.get(p.product_id) ?? 0 : p.quantity, unit: t.has(`units.${p.unit}`) ? t(`units.${p.unit}`) : p.unit,
    record: t("inventory.recordShort"), recordHref: `/inventory?record=${p.product_id}`,
  }));
  const tiles = [
    { key: undefined, label: t("inventory.allProducts"), value: all.count ?? 0, icon: Package },
    { key: "low", label: t("inventory.low"), value: low.count ?? 0, icon: TriangleAlert },
    { key: "out", label: t("health.out"), value: out.count ?? 0, icon: PackageX },
  ];

  return (
    <>
      <PageHeader title={t("inventory.title")} description={t("inventory.subtitle")} actions={
        <>
          <a download href="/api/export/inventory" className={buttonStyles({ variant: "outline" })}><Download className="size-4" />CSV</a>
          <LinkButton href="/inventory/warehouses" variant="outline"><Warehouse className="size-4" />{t("inventory.locations")}</LinkButton>
          <LinkButton href="/inventory/movements" variant="outline"><History className="size-4" />{t("inventory.movements")}</LinkButton>
          {writable && <MovementDialog key={record ?? "new"} product={options.some((p) => p.id === record) ? record : ""} label={t("inventory.record")} locations={locations.map((l) => ({ value: l.id, label: l.name }))} products={options.map((p) => ({ value: p.id, label: `${p.name} (${p.sku})` }))} />}
        </>} />
      <div className="mb-6 grid grid-cols-3 gap-2 sm:gap-3">
        {tiles.map((tile) => (
          <Link key={tile.label} href={tile.key ? `/inventory?level=${tile.key}` : "/inventory"} aria-current={level === tile.key ? "page" : undefined}
            className="rounded-lg transition hover:-translate-y-0.5 hover:shadow-md aria-[current=page]:ring-2 aria-[current=page]:ring-primary">
            <StatCard label={tile.label} value={formatNumber(tile.value, locale)} icon={tile.icon} accent={Boolean(tile.key) && tile.value > 0} />
          </Link>
        ))}
      </div>
      <div className="grid items-start gap-6 xl:grid-cols-[2.2fr_1fr]">
        <DataTable rows={rows} total={products.count ?? 0} page={page} pageSize={PAGE_SIZE} search={t("product.search")}
          filters={locations.length > 1 ? [{ param: "location", options: locations.map((l) => ({ value: l.id, label: l.name })) }] : undefined}
          columns={[
            { key: "name", header: t("product.name"), type: "title", href: "href", sort: "name" },
            { key: "sku", header: "SKU", type: "mono", sort: "sku" },
            { key: "health", header: t("inventory.health"), type: "status", statusNs: "health" },
            { key: "quantity", header: location ? t("inventory.onHandAt", { location: location.name }) : t("inventory.onHand"), type: "number", unit: "unit", align: "end", sort: "quantity" },
            { key: "days", header: t("inventory.daysLeft"), type: "number", align: "end", sort: "days_left" },
            ...(writable ? [{ key: "record", header: "", href: "recordHref", align: "end" as const }] : []),
          ]}
          empty={level ? { title: t("inventory.nothingAtLevel") } : { title: t("product.emptyTitle"), description: t("product.emptyBody") }} />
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
