"use client";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useLocale } from "next-intl";
import { formatMoney } from "@/lib/formatters";

/** One series, one currency. In right-to-left layouts time runs from right to left. */
export function SalesChart({ data, currency, label }: { data: { label: string; total: number }[]; currency: string; label: string }) {
  const locale = useLocale();
  const rtl = locale === "ar";
  return (
    <figure aria-label={label} dir="ltr" className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="#e7eae4" />
          <XAxis dataKey="label" reversed={rtl} tickLine={false} axisLine={false} fontSize={12} />
          <YAxis orientation={rtl ? "right" : "left"} tickLine={false} axisLine={false} fontSize={12} width={56}
            tickFormatter={(v: number) => new Intl.NumberFormat("en", { notation: "compact" }).format(v)} />
          <Tooltip cursor={{ fill: "#f1f4ee" }} formatter={(v) => [formatMoney(Number(v), currency, locale), label]} />
          <Bar dataKey="total" fill="#236b50" radius={[4, 4, 0, 0]} maxBarSize={44} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
      <table className="sr-only"><caption>{label}</caption><tbody>{data.map((d) => <tr key={d.label}><th scope="row">{d.label}</th><td>{formatMoney(d.total, currency, locale)}</td></tr>)}</tbody></table>
    </figure>
  );
}
