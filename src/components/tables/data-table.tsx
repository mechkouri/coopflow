"use client";
import { useState } from "react";
import { flexRender, getCoreRowModel, useReactTable, type ColumnDef } from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Search } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/fields";
import { Pill, statusTone, type Tone } from "@/components/ui/status";
import { EmptyState } from "@/components/shared/blocks";
import { Link, usePathname, useRouter } from "@/lib/i18n/routing";
import { formatDate, formatMoney, formatNumber } from "@/lib/formatters";
import { cn } from "@/lib/utils/cn";

// Columns are plain data so that Server Components can describe them.
export type Column = {
  key: string; header: string; sort?: string; align?: "end";
  type?: "text" | "mono" | "money" | "number" | "date" | "status" | "title" | "node";
  /** row key holding a secondary line, currency, unit, image or link */
  sub?: string; currency?: string; unit?: string; image?: string; href?: string; statusNs?: string; tone?: string;
};
export type Row = Record<string, React.ReactNode>;
export type Filter = { param: string; options: { value: string; label: string }[] };

export function DataTable({ columns, rows, total, page, pageSize, search, filters, empty, toolbar }: {
  columns: Column[]; rows: Row[]; total: number; page: number; pageSize: number; search?: string; filters?: Filter[];
  empty: { title: string; description?: string; action?: React.ReactNode }; toolbar?: React.ReactNode;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [term, setTerm] = useState(params.get("q") ?? "");

  const go = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    if (!("page" in changes)) next.delete("page");
    router.push(`${pathname}${next.size ? `?${next}` : ""}`);
  };

  const cell = (col: Column, row: Row): React.ReactNode => {
    // "node" cells are rendered by the page itself, for example a row action.
    if (col.type === "node") return row[col.key];
    const value = row[col.key];
    const href = col.href ? (row[col.href] as string) : undefined;
    let content: React.ReactNode = value == null || value === "" ? "—" : String(value);
    if (value != null && value !== "") {
      if (col.type === "money") content = formatMoney(value as number, row[col.currency!] as string, locale);
      else if (col.type === "number") content = `${formatNumber(value as number, locale)}${col.unit ? ` ${row[col.unit] ?? ""}` : ""}`;
      else if (col.type === "date") content = formatDate(value as string, locale);
      else if (col.type === "status") content = <Pill tone={(col.tone ? (row[col.tone] as Tone) : statusTone[String(value)]) ?? "neutral"}>{t(`${col.statusNs}.${value}`)}</Pill>;
    }
    if (col.type === "title") {
      const image = col.image ? (row[col.image] as string | null) : null;
      return (
        <div className="flex items-center gap-3">
          {col.image && (image
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={image} alt="" width={44} height={44} loading="lazy" className="size-11 shrink-0 rounded-md border border-line object-cover" />
            : <span className="size-11 shrink-0 rounded-md bg-muted" />)}
          <div className="min-w-0">
            {href ? <Link href={href} className="font-semibold hover:text-primary">{content}</Link> : <span className="font-semibold">{content}</span>}
            {col.sub && row[col.sub] ? <div className="text-[13px] text-ink-soft">{row[col.sub]}</div> : null}
          </div>
        </div>
      );
    }
    if (col.type === "mono") content = <span className="font-mono text-xs font-medium" dir="ltr">{content}</span>;
    return href ? <Link href={href} className="hover:text-primary">{content}</Link> : content;
  };

  const defs: ColumnDef<Row>[] = columns.map((col) => ({ id: col.key, header: col.header, cell: ({ row }) => cell(col, row.original), meta: col }));
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({ data: rows, columns: defs, getCoreRowModel: getCoreRowModel(), manualPagination: true, manualSorting: true });
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const sort = params.get("sort");
  const dir = params.get("dir") ?? "asc";

  return (
    <div className="space-y-3">
      {(search || filters || toolbar) && (
        <div className="no-print flex flex-wrap items-center gap-3">
          {filters?.map((filter) => (
            <div key={filter.param} className="flex flex-wrap gap-2" role="group">
              {[{ value: "", label: t("common.all") }, ...filter.options].map((o) => {
                const active = (params.get(filter.param) ?? "") === o.value;
                return (
                  <button key={o.value} type="button" aria-pressed={active} onClick={() => go({ [filter.param]: o.value || null })}
                    className={cn("h-7 rounded-full border px-3 text-xs font-medium max-md:h-9", active ? "border-primary bg-primary text-white" : "border-line bg-surface hover:bg-muted")}>
                    {o.label}
                  </button>
                );
              })}
            </div>
          ))}
          <div className="ms-auto flex flex-wrap items-center gap-2 max-sm:w-full">
            {search && (
              <form role="search" onSubmit={(e) => { e.preventDefault(); go({ q: term.trim() || null }); }} className="relative max-sm:w-full">
                <Search className="pointer-events-none absolute start-3 top-2.5 size-4 text-ink-soft" />
                <Input value={term} onChange={(e) => setTerm(e.target.value)} placeholder={search} aria-label={search} className="h-9 w-64 ps-9 max-sm:w-full" />
              </form>
            )}
            {toolbar}
          </div>
        </div>
      )}
      <div className={cn("overflow-hidden rounded-xl border border-line bg-surface shadow-card", rows.length > 0 && "max-md:overflow-visible max-md:border-0 max-md:bg-transparent max-md:shadow-none")}>
        {rows.length === 0 ? <EmptyState {...empty} /> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm max-md:block">
              <thead className="bg-canvas max-md:block max-md:bg-transparent">
                {table.getHeaderGroups().map((group) => (
                  <tr key={group.id} className="max-md:flex max-md:flex-wrap">
                    {group.headers.map((header) => {
                      const col = header.column.columnDef.meta as Column;
                      return (
                        <th key={header.id} scope="col" aria-sort={col.sort && sort === col.sort ? (dir === "asc" ? "ascending" : "descending") : undefined}
                          className={cn("border-b border-line px-4 py-2.5 text-start text-xs font-medium text-ink-soft max-md:border-0 max-md:px-2", !col.sort && "max-md:hidden", col.align === "end" && "text-end")}>
                          {col.sort ? (
                            <button type="button" className="inline-flex items-center gap-1 hover:text-ink" onClick={() => go({ sort: col.sort!, dir: sort === col.sort && dir === "asc" ? "desc" : "asc" })}>
                              {flexRender(header.column.columnDef.header, header.getContext())}
                              {sort === col.sort && (dir === "asc" ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />)}
                            </button>
                          ) : flexRender(header.column.columnDef.header, header.getContext())}
                        </th>
                      );
                    })}
                  </tr>
                ))}
              </thead>
              <tbody className="max-md:block">
                {table.getRowModel().rows.map((row) => (
                  <tr key={row.id} className="border-b border-line last:border-0 hover:bg-canvas max-md:mb-3 max-md:block max-md:rounded-xl max-md:border max-md:bg-surface max-md:py-3 max-md:shadow-card max-md:last:border">
                    {row.getVisibleCells().map((c) => {
                      const col = c.column.columnDef.meta as Column;
                      return <td key={c.id} data-label={col.type === "title" ? undefined : col.header} className={cn("px-4 py-3 align-middle max-md:flex max-md:items-center max-md:justify-between max-md:gap-3 max-md:py-1 max-md:before:text-xs max-md:before:text-ink-soft max-md:before:content-[attr(data-label)]", col.align === "end" && "tabular text-end font-medium whitespace-nowrap")}>{flexRender(c.column.columnDef.cell, c.getContext())}</td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {total > pageSize && (
        <div className="no-print flex items-center justify-between text-[13px] text-ink-soft">
          <span>{t("common.pageOf", { page, pages, total })}</span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => go({ page: String(page - 1) })}><ChevronLeft className="size-4 rtl:rotate-180" />{t("common.previous")}</Button>
            <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => go({ page: String(page + 1) })}>{t("common.next")}<ChevronRight className="size-4 rtl:rotate-180" /></Button>
          </div>
        </div>
      )}
    </div>
  );
}
