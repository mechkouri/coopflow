import { SearchX } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/blocks";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/fields";
import { requireOrg } from "@/lib/auth/context";
import { Link } from "@/lib/i18n/routing";
import { listParams, type SearchParams } from "@/lib/utils/query";

export default async function SearchPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const { supabase, org } = await requireOrg();
  const t = await getTranslations();
  const { q } = listParams(await searchParams, [], { column: "name", ascending: true });
  const like = `%${q}%`;
  const groups = q ? await Promise.all([
    supabase.from("products").select("id, name, sku").eq("organization_id", org.id).or(`name.ilike.${like},sku.ilike.${like}`).limit(10),
    supabase.from("orders").select("id, number").eq("organization_id", org.id).ilike("number", like).limit(10),
    supabase.from("buyers").select("id, company_name").eq("organization_id", org.id).ilike("company_name", like).limit(10),
    supabase.from("production_batches").select("id, number").eq("organization_id", org.id).ilike("number", like).limit(10),
  ]) : null;
  const results = groups ? [
    { title: t("nav.products"), items: (groups[0].data ?? []).map((p) => ({ href: `/products/${p.id}`, label: `${p.name} · ${p.sku}` })) },
    { title: t("nav.orders"), items: (groups[1].data ?? []).map((o) => ({ href: `/orders/${o.id}`, label: o.number })) },
    { title: t("nav.buyers"), items: (groups[2].data ?? []).map((b) => ({ href: `/buyers/${b.id}`, label: b.company_name })) },
    { title: t("nav.production"), items: (groups[3].data ?? []).map((b) => ({ href: `/production/${b.id}`, label: b.number })) },
  ].filter((g) => g.items.length) : [];

  return (
    <>
      <PageHeader title={q ? t("search.results", { query: q }) : t("nav.search")} />
      <form role="search" className="mb-6 flex gap-2 md:hidden"><Input name="q" defaultValue={q} aria-label={t("nav.search")} /><Button type="submit">{t("nav.search")}</Button></form>
      {q && results.length === 0 ? <Card><EmptyState icon={SearchX} title={t("search.none")} /></Card> : (
        <div className="grid gap-4 md:grid-cols-2">{results.map((g) => (
          <Card key={g.title}><CardHeader title={g.title} /><CardBody><ul className="space-y-2">{g.items.map((i) => <li key={i.href}><Link href={i.href} className="font-medium hover:text-primary">{i.label}</Link></li>)}</ul></CardBody></Card>
        ))}</div>
      )}
    </>
  );
}
