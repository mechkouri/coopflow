export const PAGE_SIZE = 20;
export type SearchParams = Record<string, string | string[] | undefined>;

export function listParams(params: SearchParams, sortable: string[], fallback: { column: string; ascending: boolean }) {
  const one = (key: string) => (Array.isArray(params[key]) ? params[key][0] : params[key]) ?? "";
  const page = Math.max(1, Math.min(10000, Number.parseInt(one("page"), 10) || 1));
  const sort = sortable.includes(one("sort")) ? { column: one("sort"), ascending: one("dir") !== "desc" } : fallback;
  // characters that are part of PostgREST's filter grammar are removed from free text
  const q = one("q").replace(/[%_,()*\\"]/g, " ").trim().slice(0, 80);
  return { one, page, q, sort, from: (page - 1) * PAGE_SIZE, to: page * PAGE_SIZE - 1 };
}
