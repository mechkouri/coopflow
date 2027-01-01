export const SOON_DAYS = 60;

/** Compares calendar dates (yyyy-mm-dd). The date itself is still within best-before. */
export function bestBeforeState(date: string, today: string) {
  const days = Math.round((Date.parse(date) - Date.parse(today)) / 86_400_000);
  return { days, state: days < 0 ? ("expired" as const) : days <= SOON_DAYS ? ("expiring" as const) : ("fresh" as const) };
}

export const todayIn = (timeZone: string) => new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
