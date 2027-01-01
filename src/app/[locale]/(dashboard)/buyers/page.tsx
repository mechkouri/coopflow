import { Download, Plus, Users } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { DataTable } from "@/components/tables/data-table";
import { PageHeader } from "@/components/shared/page-header";
import { LinkButton } from "@/components/shared/blocks";
import { buttonStyles } from "@/components/ui/button";
import { requireOrg } from "@/lib/auth/context";
import { countryName } from "@/lib/formatters";
import { listParams, PAGE_SIZE, type SearchParams } from "@/lib/utils/query";
import { buyerTypes } from "@/lib/validations/options";

export default async function BuyersPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const { supabase, org, can } = await requireOrg();
  const t = await getTranslations();
  const locale = await getLocale();
  const { page, q, sort, from, to, one } = listParams(await searchParams, ["company_name", "country", "created_at"], { column: "company_name", ascending: true });
  let query = supabase.from("buyers").select("id, company_name, contact_name, email, country, buyer_type, created_at", { count: "exact" })
    .eq("organization_id", org.id).order(sort.column, { ascending: sort.ascending }).range(from, to);
  query = one("archived") === "yes" ? query.not("archived_at", "is", null) : query.is("archived_at", null);
  const type = buyerTypes.find((v) => v === one("type"));
  if (type) query = query.eq("buyer_type", type);
  if (q) query = query.or(`company_name.ilike.%${q}%,contact_name.ilike.%${q}%,email.ilike.%${q}%`);
  const { data, count, error } = await query;
  if (error) throw error;
  const ids = data.map((b) => b.id);
  const stats = ids.length ? (await supabase.from("buyer_stats").select("buyer_id, order_count, last_order_date").in("buyer_id", ids)).data ?? [] : [];
  const rows = data.map((b) => {
    const s = stats.find((x) => x.buyer_id === b.id);
    return {
      id: b.id, href: `/buyers/${b.id}`, company: b.company_name, meta: [b.contact_name, b.email].filter(Boolean).join(" · "),
      country: countryName(b.country, locale), type: t(`buyerTypes.${b.buyer_type}`), orders: s?.order_count ?? 0, last: s?.last_order_date,
    };
  });
  const create = can("buyers.write") ? <LinkButton href="/buyers/new"><Plus className="size-4" />{t("buyer.create")}</LinkButton> : undefined;

  return (
    <>
      <PageHeader title={t("buyer.title")} description={t("buyer.subtitle")} actions={
        <><a download href="/api/export/buyers" className={buttonStyles({ variant: "outline" })}><Download className="size-4" />CSV</a>{create}</>} />
      <DataTable rows={rows} total={count ?? 0} page={page} pageSize={PAGE_SIZE} search={t("buyer.search")}
        filters={[{ param: "type", options: buyerTypes.map((v) => ({ value: v, label: t(`buyerTypes.${v}`) })) }, { param: "archived", options: [{ value: "yes", label: t("buyer.archived") }] }]}
        columns={[
          { key: "company", header: t("buyer.company_name"), type: "title", sub: "meta", href: "href", sort: "company_name" },
          { key: "country", header: t("buyer.country"), sort: "country" },
          { key: "type", header: t("buyer.buyer_type") },
          { key: "orders", header: t("buyer.totalOrders"), type: "number", align: "end" },
          { key: "last", header: t("buyer.latestOrder"), type: "date" },
        ]}
        empty={{ title: t("buyer.emptyTitle"), description: t("buyer.emptyBody"), action: create ?? <Users className="size-4" /> }} />
    </>
  );
}
