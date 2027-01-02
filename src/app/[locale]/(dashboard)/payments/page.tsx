import { CheckCircle2, MessageCircle, TriangleAlert, Wallet } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, StatCard } from "@/components/shared/blocks";
import { Card } from "@/components/ui/card";
import { Pill } from "@/components/ui/status";
import { buttonStyles } from "@/components/ui/button";
import { requireOrg } from "@/lib/auth/context";
import { formatDate, formatMoney } from "@/lib/formatters";
import { Link } from "@/lib/i18n/routing";
import { allRows } from "@/lib/utils/all-rows";
import { sumByCurrency } from "@/lib/utils/sum";
import { whatsappLink } from "@/lib/utils/whatsapp";

export default async function PaymentsPage() {
  const { supabase, org } = await requireOrg();
  const t = await getTranslations("money");
  const locale = await getLocale();
  const rows = await allRows((a, b) => supabase.from("order_balances").select("*").eq("organization_id", org.id).gt("balance", 0).order("due_date").order("order_id").range(a, b));
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: org.timezone }).format(new Date());
  const late = rows.filter((r) => r.due_date! < today);
  const show = (list: typeof rows) => sumByCurrency(list.map((r) => ({ currency: r.currency, value: r.balance }))).map((s) => formatMoney(s.total, s.currency, locale)).join(" · ") || formatMoney(0, org.currency, locale);

  return (
    <>
      <PageHeader title={t("title")} description={t("subtitle")} />
      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4">
        <StatCard label={t("outstanding")} value={show(rows)} icon={Wallet} />
        <StatCard label={t("overdue")} value={show(late)} icon={TriangleAlert} accent />
      </div>
      {!rows.length ? <Card><EmptyState icon={CheckCircle2} title={t("allPaid")} /></Card> : (
        <ul className="space-y-3">
          {rows.map((r) => {
            const amount = formatMoney(r.balance!, r.currency!, locale);
            const due = formatDate(r.due_date, locale, org.date_format);
            return (
              <li key={r.order_id}>
                <Card className="flex flex-wrap items-center gap-4 p-4">
                  <div className="min-w-48 flex-1">
                    <Link href={`/orders/${r.order_id}`} className="font-semibold hover:text-primary"><bdi>{r.company_name}</bdi></Link>
                    <div className="font-mono text-xs text-ink-soft" dir="ltr">{r.number}</div>
                  </div>
                  <Pill tone={r.due_date! < today ? "warning" : "neutral"}>{t(r.due_date! < today ? "dueWas" : "dueOn", { date: due })}</Pill>
                  <div className="tabular ms-auto text-lg font-semibold">{amount}</div>
                  <a className={buttonStyles({ variant: "outline", size: "sm" })} target="_blank" rel="noreferrer"
                    href={whatsappLink(t("reminderText", { number: r.number!, amount, date: due, org: org.name }), r.phone, r.country)}>
                    <MessageCircle className="size-4" />{t("remind")}
                  </a>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
