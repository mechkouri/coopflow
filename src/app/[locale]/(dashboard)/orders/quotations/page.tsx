import { getTranslations } from "next-intl/server";
import { DataTable } from "@/components/tables/data-table";
import { PageHeader } from "@/components/shared/page-header";
import { LinkButton } from "@/components/shared/blocks";
import { requireOrg } from "@/lib/auth/context";
import { listParams, PAGE_SIZE, type SearchParams } from "@/lib/utils/query";

const statuses = ["new", "reviewing", "converted", "rejected", "spam"] as const;

export default async function QuotationsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const { supabase, org } = await requireOrg();
  const t = await getTranslations();
  const { page, q, from, to, one } = listParams(await searchParams, [], { column: "created_at", ascending: false });
  let query = supabase.from("quote_requests").select("id, company_name, contact_name, email, status, created_at", { count: "exact" })
    .eq("organization_id", org.id).order("created_at", { ascending: false }).range(from, to);
  const status = statuses.find((s) => s === one("status"));
  query = status ? query.eq("status", status) : query.neq("status", "spam");
  if (q) query = query.or(`company_name.ilike.%${q}%,email.ilike.%${q}%`);
  const { data, count, error } = await query;
  if (error) throw error;
  return (
    <>
      <PageHeader title={t("quote.title")} description={t("quote.subtitle")} breadcrumbs={[{ label: t("order.title"), href: "/orders" }, { label: t("quote.title") }]}
        actions={<LinkButton href="/settings/catalog" variant="outline">{t("nav.catalogue")}</LinkButton>} />
      <DataTable rows={data.map((r) => ({ id: r.id, href: `/orders/quotations/${r.id}`, company: r.company_name, meta: `${r.contact_name} · ${r.email}`, date: r.created_at.slice(0, 10), status: r.status }))}
        total={count ?? 0} page={page} pageSize={PAGE_SIZE} search={t("buyer.search")}
        filters={[{ param: "status", options: statuses.map((s) => ({ value: s, label: t(`quoteStatus.${s}`) })) }]}
        columns={[
          { key: "company", header: t("buyer.company_name"), type: "title", sub: "meta", href: "href" },
          { key: "date", header: t("quote.received"), type: "date" },
          { key: "status", header: t("common.status"), type: "status", statusNs: "quoteStatus" },
        ]}
        empty={{ title: t("quote.emptyTitle"), description: t("quote.emptyBody") }} />
    </>
  );
}
