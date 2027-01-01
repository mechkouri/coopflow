import { Download, FileText, Plus } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { DataTable } from "@/components/tables/data-table";
import { PageHeader } from "@/components/shared/page-header";
import { LinkButton } from "@/components/shared/blocks";
import { buttonStyles } from "@/components/ui/button";
import { requireOrg } from "@/lib/auth/context";
import { listParams, PAGE_SIZE, type SearchParams } from "@/lib/utils/query";
import { orderStatuses } from "@/lib/validations/options";

export default async function OrdersPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const { supabase, org, can } = await requireOrg();
  const t = await getTranslations();
  const { page, q, sort, from, to, one } = listParams(await searchParams, ["number", "order_date", "total"], { column: "order_date", ascending: false });
  let query = supabase.from("orders").select("id, number, status, order_date, total, currency, buyers!inner(company_name)", { count: "exact" })
    .eq("organization_id", org.id).order(sort.column, { ascending: sort.ascending }).order("number", { ascending: false }).range(from, to);
  const status = orderStatuses.find((s) => s === one("status"));
  if (status) query = query.eq("status", status);
  if (q) {
    const matches = await supabase.from("buyers").select("id").eq("organization_id", org.id).ilike("company_name", `%${q}%`).limit(50);
    const ids = (matches.data ?? []).map((b) => b.id);
    query = query.or(ids.length ? `number.ilike.%${q}%,buyer_id.in.(${ids.join(",")})` : `number.ilike.%${q}%`);
  }
  const { data, count, error } = await query;
  if (error) throw error;
  const rows = data.map((o) => ({ id: o.id, href: `/orders/${o.id}`, number: o.number, buyer: o.buyers.company_name, date: o.order_date, status: o.status, total: o.total, currency: o.currency }));
  const create = can("orders.write") ? <LinkButton href="/orders/new"><Plus className="size-4" />{t("order.create")}</LinkButton> : undefined;

  return (
    <>
      <PageHeader title={t("order.title")} description={t("order.subtitle")} actions={
        <>
          <a download href="/api/export/orders" className={buttonStyles({ variant: "outline" })}><Download className="size-4" />CSV</a>
          <LinkButton href="/orders/quotations" variant="outline"><FileText className="size-4" />{t("quote.title")}</LinkButton>
          {create}
        </>} />
      <DataTable rows={rows} total={count ?? 0} page={page} pageSize={PAGE_SIZE} search={t("order.search")}
        filters={[{ param: "status", options: orderStatuses.map((s) => ({ value: s, label: t(`orderStatus.${s}`) })) }]}
        columns={[
          { key: "number", header: t("order.number"), type: "mono", href: "href", sort: "number" },
          { key: "buyer", header: t("order.buyer_id"), type: "title", href: "href" },
          { key: "date", header: t("order.order_date"), type: "date", sort: "order_date" },
          { key: "status", header: t("common.status"), type: "status", statusNs: "orderStatus" },
          { key: "total", header: t("order.total"), type: "money", currency: "currency", align: "end", sort: "total" },
        ]}
        empty={{ title: t("order.emptyTitle"), description: t("order.emptyBody"), action: create }} />
    </>
  );
}
