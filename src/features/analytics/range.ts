export const ranges = ["7", "30", "90", "year", "custom"] as const;
export type Range = (typeof ranges)[number];

const isDate = (v: string | undefined): v is string => Boolean(v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)));

/** Calendar dates in the cooperative's timezone. */
export function resolveRange(params: { range?: string; from?: string; to?: string }, timeZone: string, now = new Date()) {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone }).format(now);
  const range: Range = ranges.find((r) => r === params.range) ?? "30";
  const back = (days: number) => new Date(Date.parse(`${today}T00:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10);
  if (range === "custom" && isDate(params.from) && isDate(params.to)) {
    const [from, to] = [params.from, params.to].sort();
    return { range, from, to };
  }
  if (range === "year") return { range, from: `${today.slice(0, 4)}-01-01`, to: today };
  const days = range === "custom" ? 30 : Number(range);
  return { range, from: back(days - 1), to: today };
}
