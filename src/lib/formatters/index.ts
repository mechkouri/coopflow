const tag = (locale: string) => (locale === "ar" ? "ar-MA" : locale === "fr" ? "fr-MA" : "en-GB");

export function formatMoney(amount: number | string, currency: string, locale: string) {
  return new Intl.NumberFormat(tag(locale), { style: "currency", currency, currencyDisplay: "code", minimumFractionDigits: 2 }).format(Number(amount));
}
export function formatNumber(value: number | string, locale: string, digits = 3) {
  return new Intl.NumberFormat(tag(locale), { maximumFractionDigits: digits }).format(Number(value));
}
export function formatDate(value: string | Date | null | undefined, locale: string, style: "short" | "medium" | "long" = "medium", timeZone?: string) {
  if (!value) return "—";
  const dateOnly = typeof value === "string" && value.length === 10; // calendar dates must not shift with timezones
  return new Intl.DateTimeFormat(tag(locale), { dateStyle: style, timeZone: dateOnly ? "UTC" : timeZone }).format(new Date(value));
}
export function formatDateTime(value: string, locale: string, timeZone?: string) {
  return new Intl.DateTimeFormat(tag(locale), { dateStyle: "medium", timeStyle: "short", timeZone }).format(new Date(value));
}
export function countryName(code: string | null | undefined, locale: string) {
  if (!code) return "—";
  return new Intl.DisplayNames([tag(locale)], { type: "region" }).of(code) ?? code;
}
