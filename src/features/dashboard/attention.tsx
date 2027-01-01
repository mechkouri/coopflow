import { ChevronRight, HandCoins, ShieldCheck, TriangleAlert } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { requireOrg } from "@/lib/auth/context";
import { formatMoney } from "@/lib/formatters";
import { Link } from "@/lib/i18n/routing";
import { allRows } from "@/lib/utils/all-rows";
import { sumByCurrency } from "@/lib/utils/sum";

/** Money and deadlines that cost the cooperative if nobody looks. Hidden when there is nothing to do. */
export async function Attention() {
  const { supabase, org, can } = await requireOrg();
  const t = await getTranslations("attention");
  const locale = await getLocale();
  const now = new Date().getTime();
  const day = (offset: number) => new Intl.DateTimeFormat("en-CA", { timeZone: org.timezone }).format(new Date(now + offset * 86_400_000));
  const [late, owed, permits] = await Promise.all([
    allRows((a, b) => supabase.from("order_balances").select("currency, balance").eq("organization_id", org.id).gt("balance", 0).lt("due_date", day(0)).order("order_id").range(a, b)),
    can("members.write") ? allRows((a, b) => supabase.from("member_balances").select("currency, balance").eq("organization_id", org.id).gt("balance", 0).order("member_id").order("currency").range(a, b)) : [],
    supabase.from("permits").select("id", { count: "exact", head: true }).eq("organization_id", org.id).lte("expires_on", day(60)),
  ]);
  const show = (rows: { currency: string | null; balance: number | null }[]) => sumByCurrency(rows.map((r) => ({ currency: r.currency, value: r.balance }))).map((s) => formatMoney(s.total, s.currency, locale)).join(" · ");
  const items = [
    late.length > 0 && { href: "/payments", icon: TriangleAlert, text: t("late", { amount: show(late) }) },
    owed.length > 0 && { href: "/members", icon: HandCoins, text: t("owed", { amount: show(owed) }) },
    (permits.count ?? 0) > 0 && { href: "/permits", icon: ShieldCheck, text: t("permits", { count: permits.count! }) },
  ].filter((i) => !!i);
  if (!items.length) return null;
  return (
    <Card className="mb-6">
      <CardHeader title={t("title")} />
      <CardBody className="grid gap-2 md:grid-cols-3">
        {items.map((item) => (
          <Link key={item.href} href={item.href} className="lift flex items-center gap-3 rounded-lg border border-line bg-canvas p-3 font-medium">
            <item.icon className="size-4 shrink-0 text-terracotta" /><span className="flex-1">{item.text}</span><ChevronRight className="size-3 shrink-0 rtl:rotate-180" />
          </Link>
        ))}
      </CardBody>
    </Card>
  );
}
