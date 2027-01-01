import { X } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { ActionButton } from "@/components/shared/action-button";
import { Progress } from "@/components/shared/blocks";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { requireOrg } from "@/lib/auth/context";
import { formatDate, formatMoney } from "@/lib/formatters";
import { sumByCurrency } from "@/lib/utils/sum";
import { voidOrderPayment } from "./actions";
import { OrderPaymentForm } from "./forms";

/** What the buyer has paid on one order. Rendered only for orders that are confirmed or later. */
export async function PaymentsCard({ orderId, total, currency }: { orderId: string; total: number; currency: string }) {
  const { supabase, org, can } = await requireOrg();
  const t = await getTranslations("money");
  const locale = await getLocale();
  const { data, error } = await supabase.from("order_payments").select("id, amount, paid_on, method, note").eq("organization_id", org.id).eq("order_id", orderId).is("voided_at", null).order("paid_on");
  if (error) throw error;
  const paid = sumByCurrency(data.map((p) => ({ currency, value: p.amount })))[0]?.total ?? 0;
  const balance = (Math.round(total * 100) - Math.round(paid * 100)) / 100;
  const write = can("payments.write");
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: org.timezone }).format(new Date());
  return (
    <Card>
      <CardHeader title={t("payments")} />
      <CardBody className="space-y-4">
        <div>
          <div className="mb-2 flex justify-between gap-2 text-[13px]"><span>{t("paidSoFar", { amount: formatMoney(paid, currency, locale) })}</span><span className="font-semibold">{balance > 0 ? t("remaining", { amount: formatMoney(balance, currency, locale) }) : t("settled")}</span></div>
          <Progress value={total > 0 ? (paid / total) * 100 : 100} />
        </div>
        <ul className="divide-y divide-line">
          {data.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-2 py-2 text-[13px]">
              <span>{formatDate(p.paid_on, locale, org.date_format)} · {t(`method_${p.method}`)}{p.note && <> · <bdi>{p.note}</bdi></>}</span>
              <span className="flex items-center gap-1"><span className="tabular font-semibold">{formatMoney(p.amount, currency, locale)}</span>
                {write && <ActionButton size="icon" variant="ghost" confirm={{ title: t("voidTitle"), description: t("voidBody") }} action={voidOrderPayment.bind(null, p.id)}><X className="size-4" /><span className="sr-only">{t("voidTitle")}</span></ActionButton>}
              </span>
            </li>
          ))}
        </ul>
        {write && balance > 0 && <OrderPaymentForm orderId={orderId} today={today} balance={balance.toFixed(2)} />}
      </CardBody>
    </Card>
  );
}
