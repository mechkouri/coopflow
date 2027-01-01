import { Download } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { DataTable } from "@/components/tables/data-table";
import { PageHeader } from "@/components/shared/page-header";
import { buttonStyles } from "@/components/ui/button";
import { requireOrg } from "@/lib/auth/context";
import { listParams, PAGE_SIZE, type SearchParams } from "@/lib/utils/query";
import { batchStatuses } from "@/lib/validations/options";

export default async function BatchTablePage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const { supabase, org } = await requireOrg();
  const t = await getTranslations();
  const { page, q, sort, from, to, one } = listParams(await searchParams, ["number", "expected_date", "created_at"], { column: "created_at", ascending: false });
  let query = supabase.from("production_batches").select("id, number, status, target_quantity, completed_quantity, unit, expected_date, products(name)", { count: "exact" })
    .eq("organization_id", org.id).order(sort.column, { ascending: sort.ascending }).range(from, to);
  const status = batchStatuses.find((s) => s === one("status"));
  if (status) query = query.eq("status", status);
  if (q) query = query.ilike("number", `%${q}%`);
  const { data, count, error } = await query;
  if (error) throw error;
  const rows = data.map((b) => ({
    id: b.id, href: `/production/${b.id}`, number: b.number, product: b.products?.name, status: b.status, target: b.target_quantity,
    completed: b.completed_quantity, unit: t.has(`units.${b.unit}`) ? t(`units.${b.unit}`) : b.unit, due: b.expected_date,
  }));
  return (
    <>
      <PageHeader title={t("batch.table")} breadcrumbs={[{ label: t("batch.title"), href: "/production" }, { label: t("batch.table") }]}
        actions={<a download href="/api/export/production" className={buttonStyles({ variant: "outline" })}><Download className="size-4" />CSV</a>} />
      <DataTable rows={rows} total={count ?? 0} page={page} pageSize={PAGE_SIZE} search={t("batch.search")}
        filters={[{ param: "status", options: batchStatuses.map((s) => ({ value: s, label: t(`batchStatus.${s}`) })) }]}
        columns={[
          { key: "number", header: t("batch.number"), type: "mono", href: "href", sort: "number" },
          { key: "product", header: t("order.product"), type: "title", href: "href" },
          { key: "status", header: t("common.status"), type: "status", statusNs: "batchStatus" },
          { key: "target", header: t("batch.target_quantity"), type: "number", unit: "unit" },
          { key: "completed", header: t("batch.completed_quantity"), type: "number", unit: "unit" },
          { key: "due", header: t("batch.expected_date"), type: "date", sort: "expected_date" },
        ]}
        empty={{ title: t("batch.emptyTitle"), description: t("batch.emptyBody") }} />
    </>
  );
}
