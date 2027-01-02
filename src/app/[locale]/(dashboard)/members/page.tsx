import { notFound } from "next/navigation";
import { HandCoins, Plus } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, StatCard } from "@/components/shared/blocks";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { requireOrg } from "@/lib/auth/context";
import { formatMoney } from "@/lib/formatters";
import { Link } from "@/lib/i18n/routing";
import { allRows } from "@/lib/utils/all-rows";
import { sumByCurrency } from "@/lib/utils/sum";
import { MemberForm } from "@/features/members/forms";
import { emptyMember } from "@/features/members/schemas";

export default async function MembersPage() {
  const { supabase, org, can } = await requireOrg();
  if (!can("deliveries.write")) notFound();
  const money = can("members.write");
  const t = await getTranslations("members");
  const locale = await getLocale();
  const [members, balances] = await Promise.all([
    allRows((a, b) => supabase.from("members").select("id, full_name, village").eq("organization_id", org.id).is("archived_at", null).order("full_name").order("id").range(a, b)),
    money ? allRows((a, b) => supabase.from("member_balances").select("member_id, currency, balance").eq("organization_id", org.id).order("member_id").order("currency").range(a, b)) : [],
  ]);
  const owed = (id: string) => balances.filter((b) => b.member_id === id && Number(b.balance) !== 0);
  const totals = sumByCurrency(balances.map((b) => ({ currency: b.currency, value: b.balance })));

  return (
    <>
      <PageHeader title={t("title")} description={t("subtitle")} />
      {money && members.length > 0 && (
        <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4">
          <StatCard label={t("owedTotal")} icon={HandCoins} accent value={totals.map((s) => formatMoney(s.total, s.currency, locale)).join(" · ") || formatMoney(0, org.currency, locale)} />
          <StatCard label={t("count")} value={members.length} />
        </div>
      )}
      {!members.length ? <Card><EmptyState icon={HandCoins} title={t("empty")} description={t("emptyBody")} /></Card> : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {members.map((m) => (
            <li key={m.id}>
              <Link href={`/members/${m.id}`} className="lift flex h-full items-center justify-between gap-3 rounded-lg border border-line bg-surface p-4">
                <span className="min-w-0"><span className="block truncate font-semibold"><bdi>{m.full_name}</bdi></span><span className="text-xs text-ink-soft"><bdi>{m.village}</bdi></span></span>
                {money && <span className="tabular shrink-0 font-semibold">{owed(m.id).map((b) => formatMoney(b.balance!, b.currency!, locale)).join(" · ") || "—"}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {money && (
        <details className="mt-6" open={!members.length}>
          <summary className="flex w-fit cursor-pointer items-center gap-2 font-medium text-primary"><Plus className="size-4" />{t("add")}</summary>
          <Card className="mt-3"><CardHeader title={t("add")} /><CardBody><MemberForm defaults={emptyMember} /></CardBody></Card>
        </details>
      )}
    </>
  );
}
