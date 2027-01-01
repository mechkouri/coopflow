import type { Report } from "./queries";
import { formatDate } from "@/lib/formatters";

/** Splits monthly sales into one series per currency so amounts are never added across currencies. */
export function monthlySeries(report: Report, locale: string) {
  const currencies = [...new Set(report.sales_by_month.map((m) => m.currency))];
  return currencies.map((currency) => ({
    currency,
    data: report.sales_by_month.filter((m) => m.currency === currency).map((m) => ({
      label: new Intl.DateTimeFormat(locale === "ar" ? "ar-MA" : locale, { month: "short", year: "2-digit", timeZone: "UTC" }).format(new Date(`${m.month}-01T00:00:00Z`)) || formatDate(`${m.month}-01`, locale),
      total: m.total,
    })),
  }));
}
