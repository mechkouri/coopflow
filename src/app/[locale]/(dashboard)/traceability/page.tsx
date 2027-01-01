import { getTranslations } from "next-intl/server";
import { DataTable } from "@/components/tables/data-table";
import { PageHeader } from "@/components/shared/page-header";
import { requireOrg } from "@/lib/auth/context";
import { listParams, PAGE_SIZE, type SearchParams } from "@/lib/utils/query";

export default async function TraceabilityPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const { supabase, org } = await requireOrg();
  const t = await getTranslations();
  const { page, q, from, to } = listParams(await searchParams, [], { column: "created_at", ascending: false });
  let query = supabase.from("production_batches").select("id, number, status, products(name), batch_publications(is_enabled)", { count: "exact" })
    .eq("organization_id", org.id).neq("status", "cancelled").order("created_at", { ascending: false }).range(from, to);
  if (q) query = query.ilike("number", `%${q}%`);
  const { data, count, error } = await query;
  if (error) throw error;
  const rows = data.map((b) => {
    const publication = [b.batch_publications].flat()[0];
    return { id: b.id, href: `/traceability/${b.id}`, number: b.number, product: b.products?.name, status: b.status, visibility: publication?.is_enabled ? "active" : "draft" };
  });
  return (
    <>
      <PageHeader title={t("traceability.title")} description={t("traceability.subtitle")} />
      <DataTable rows={rows} total={count ?? 0} page={page} pageSize={PAGE_SIZE} search={t("batch.search")}
        columns={[
          { key: "number", header: t("batch.number"), type: "mono", href: "href" },
          { key: "product", header: t("order.product"), type: "title", href: "href" },
          { key: "status", header: t("common.status"), type: "status", statusNs: "batchStatus" },
          { key: "visibility", header: t("traceability.publicPage"), type: "status", statusNs: "visibility" },
        ]}
        empty={{ title: t("batch.emptyTitle"), description: t("traceability.emptyBody") }} />
    </>
  );
}
