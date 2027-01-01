import { Download } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { DataTable } from "@/components/tables/data-table";
import { PageHeader } from "@/components/shared/page-header";
import { buttonStyles } from "@/components/ui/button";
import { requireOrg } from "@/lib/auth/context";
import { formatDateTime } from "@/lib/formatters";
import { listParams, PAGE_SIZE, type SearchParams } from "@/lib/utils/query";

const types = ["entry", "issue", "adjustment", "transfer_in", "transfer_out", "production_receipt", "order_shipment"] as const;

export default async function MovementsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const { supabase, org } = await requireOrg();
  const t = await getTranslations();
  const locale = await getLocale();
  const { page, from, to, one } = listParams(await searchParams, [], { column: "created_at", ascending: false });
  let query = supabase.from("inventory_movements").select("id, type, quantity, unit, note, created_at, products(name), inventory_locations(name), profiles(full_name)", { count: "exact" })
    .eq("organization_id", org.id).order("created_at", { ascending: false }).range(from, to);
  const type = types.find((v) => v === one("type"));
  if (type) query = query.eq("type", type);
  const { data, count, error } = await query;
  if (error) throw error;
  const rows = data.map((m) => ({
    id: m.id, date: formatDateTime(m.created_at, locale, org.timezone), product: m.products?.name, type: t(`movementType.${m.type}`), location: m.inventory_locations?.name,
    quantity: m.quantity, unit: t.has(`units.${m.unit}`) ? t(`units.${m.unit}`) : m.unit, user: m.profiles?.full_name, note: m.note,
  }));
  return (
    <>
      <PageHeader title={t("inventory.movements")} description={t("inventory.ledger")} breadcrumbs={[{ label: t("inventory.title"), href: "/inventory" }, { label: t("inventory.movements") }]}
        actions={<a download href="/api/export/movements" className={buttonStyles({ variant: "outline" })}><Download className="size-4" />CSV</a>} />
      <DataTable rows={rows} total={count ?? 0} page={page} pageSize={PAGE_SIZE}
        filters={[{ param: "type", options: types.map((v) => ({ value: v, label: t(`movementType.${v}`) })) }]}
        columns={[
          { key: "date", header: t("inventory.date") }, { key: "product", header: t("order.product"), type: "title" }, { key: "type", header: t("inventory.type") },
          { key: "location", header: t("inventory.location") }, { key: "user", header: t("inventory.user") }, { key: "note", header: t("inventory.note") },
          { key: "quantity", header: t("order.quantity"), type: "number", unit: "unit", align: "end" },
        ]}
        empty={{ title: t("inventory.noMovements") }} />
    </>
  );
}
