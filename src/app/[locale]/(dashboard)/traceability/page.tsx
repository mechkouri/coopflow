import { getLocale, getTranslations } from "next-intl/server";
import { formatDate } from "@/lib/formatters";
import { bestBeforeState, SOON_DAYS, todayIn } from "@/lib/utils/best-before";
import { DataTable } from "@/components/tables/data-table";
import { PageHeader } from "@/components/shared/page-header";
import { requireOrg } from "@/lib/auth/context";
import { listParams, PAGE_SIZE, type SearchParams } from "@/lib/utils/query";

export default async function TraceabilityPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const { supabase, org } = await requireOrg();
  const t = await getTranslations();
  const locale = await getLocale();
  const { page, q, from, to, one } = listParams(await searchParams, [], { column: "created_at", ascending: false });
  const today = todayIn(org.timezone);
  const expiry = (["expiring", "expired"] as const).find((v) => v === one("expiry"));
  let query = supabase.from("production_batches").select("id, number, status, best_before, products(name), batch_publications(is_enabled)", { count: "exact" })
    .eq("organization_id", org.id).neq("status", "cancelled").order("created_at", { ascending: false }).range(from, to);
  if (q) query = query.ilike("number", `%${q}%`);
  if (expiry === "expired") query = query.lt("best_before", today);
  if (expiry === "expiring") query = query.gte("best_before", today).lte("best_before", new Date(Date.parse(today) + SOON_DAYS * 86_400_000).toISOString().slice(0, 10));
  const { data, count, error } = await query;
  if (error) throw error;
  const rows = data.map((b) => {
    const publication = [b.batch_publications].flat()[0];
    return { id: b.id, href: `/traceability/${b.id}`, number: b.number, product: b.products?.name, status: b.status, visibility: publication?.is_enabled ? "active" : "draft",
      bestBefore: b.best_before ? formatDate(b.best_before, locale) : null, expiry: b.best_before ? bestBeforeState(b.best_before, today).state : null };
  });
  return (
    <>
      <PageHeader title={t("traceability.title")} description={t("traceability.subtitle")} />
      <DataTable rows={rows} total={count ?? 0} page={page} pageSize={PAGE_SIZE} search={t("batch.search")}
        filters={[{ param: "expiry", options: [{ value: "expiring", label: t("expiry.expiring") }, { value: "expired", label: t("expiry.expired") }] }]}
        columns={[
          { key: "number", header: t("batch.number"), type: "mono", href: "href" },
          { key: "product", header: t("order.product"), type: "title", href: "href" },
          { key: "bestBefore", header: t("traceability.bestBefore") },
          { key: "expiry", header: t("traceability.freshness"), type: "status", statusNs: "expiry" },
          { key: "status", header: t("common.status"), type: "status", statusNs: "batchStatus" },
          { key: "visibility", header: t("traceability.publicPage"), type: "status", statusNs: "visibility" },
        ]}
        empty={expiry ? { title: t("traceability.noneExpiry") } : { title: t("batch.emptyTitle"), description: t("traceability.emptyBody") }} />
    </>
  );
}
