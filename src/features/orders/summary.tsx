import { getLocale, getTranslations } from "next-intl/server";
import { formatMoney, formatNumber } from "@/lib/formatters";

type Order = {
  currency: string; subtotal: number; discount_amount: number; tax_label: string | null; tax_rate: number; tax_total: number; shipping_amount: number; total: number;
  order_items: { id: string; description: string; unit: string; quantity: number; unit_price: number; line_total: number | null; position: number }[];
};

export async function OrderLines({ order }: { order: Order }) {
  const t = await getTranslations();
  const locale = await getLocale();
  const money = (v: number) => formatMoney(v, order.currency, locale);
  const unit = (u: string) => (t.has(`units.${u}`) ? t(`units.${u}`) : u);
  const totals: [string, number][] = [
    [t("order.subtotal"), order.subtotal], [t("order.discount"), -order.discount_amount],
    [order.tax_label ? `${order.tax_label} (${order.tax_rate}%)` : `${t("order.tax")} (${order.tax_rate}%)`, order.tax_total], [t("order.shipping"), order.shipping_amount],
  ];
  return (
    <div className="tabular">
      <ul className="divide-y divide-line">
        {[...order.order_items].sort((a, b) => a.position - b.position).map((i) => (
          <li key={i.id} className="flex items-start justify-between gap-4 py-2.5">
            <div><div className="font-medium">{i.description}</div><div className="text-[13px] text-ink-soft">{formatNumber(i.quantity, locale)} {unit(i.unit)} × {money(i.unit_price)}</div></div>
            <div className="font-semibold">{money(i.line_total ?? 0)}</div>
          </li>
        ))}
      </ul>
      <dl className="mt-2 space-y-1 border-t border-line pt-3">
        {totals.map(([label, value]) => <div key={label} className="flex justify-between text-ink-soft"><dt>{label}</dt><dd>{money(value)}</dd></div>)}
        <div className="flex justify-between text-lg font-semibold"><dt>{t("order.total")}</dt><dd>{money(order.total)}</dd></div>
      </dl>
    </div>
  );
}
