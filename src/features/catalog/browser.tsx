"use client";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ArrowRight, Check, Clock, Package, Plus, Search, ShoppingBag, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Input } from "@/components/ui/fields";
import { Link } from "@/lib/i18n/routing";
import { cn } from "@/lib/utils/cn";
import { InquiryForm } from "./inquiry-form";

export type CatalogItem = {
  id: string; name: string; description: string | null; category: string | null; image: string | null;
  unit: string; moq: number; moqLabel: string; leadLabel: string; price: string | null;
};

const chip = "h-10 shrink-0 rounded-full border px-4 text-[13px] font-medium transition-colors";

/** Search, filtering and the quotation basket. Nothing is sent until the buyer submits the form. */
export function CatalogBrowser({ slug, items, inquiries, initialCategory, initialProduct }: {
  slug: string; items: CatalogItem[]; inquiries: boolean; initialCategory?: string; initialProduct?: string;
}) {
  const t = useTranslations();
  const categories = [...new Set(items.map((p) => p.category).filter(Boolean))] as string[];
  const [category, setCategory] = useState(categories.includes(initialCategory ?? "") ? initialCategory! : "");
  const [term, setTerm] = useState("");
  const [picked, setPicked] = useState<string[]>(items.some((p) => p.id === initialProduct) ? [initialProduct!] : []);
  const [atForm, setAtForm] = useState(false);
  const form = useRef<HTMLElement>(null);

  // the floating basket steps aside once the form itself is on screen
  useEffect(() => {
    if (!form.current) return;
    const observer = new IntersectionObserver(([entry]) => setAtForm(entry.isIntersecting));
    observer.observe(form.current);
    return () => observer.disconnect();
  }, []);

  const needle = term.trim().toLocaleLowerCase();
  const shown = items.filter((p) => (!category || p.category === category) && (!needle || `${p.name} ${p.description ?? ""} ${p.category ?? ""}`.toLocaleLowerCase().includes(needle)));
  const toggle = (id: string) => setPicked((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));

  return (
    <>
      <section id="products" aria-labelledby="products-title">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <h2 id="products-title" className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">{t("catalog.products")}</h2>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute start-3.5 top-3 size-4 text-ink-soft" />
            <Input type="search" value={term} onChange={(e) => setTerm(e.target.value)} placeholder={t("catalog.search")} aria-label={t("catalog.search")} className="rounded-full ps-10" />
          </div>
        </div>
        {categories.length > 0 && (
          <div role="group" aria-label={t("product.category_id")} className="no-scrollbar sticky top-16 z-10 -mx-4 mb-4 flex gap-2 overflow-x-auto bg-canvas/95 px-4 py-2 backdrop-blur">
            {["", ...categories].map((c) => (
              <button key={c || "all"} type="button" aria-pressed={category === c} onClick={() => setCategory(c)}
                className={cn(chip, category === c ? "border-ink bg-ink text-white" : "border-line bg-surface hover:border-ink/30")}>
                {c || t("common.all")}
              </button>
            ))}
          </div>
        )}
        {shown.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line bg-surface py-14 text-center text-ink-soft">
            <Package className="mx-auto mb-3 size-6" />
            <p>{t(items.length ? "catalog.noMatch" : "catalog.empty")}</p>
          </div>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3">
            {shown.map((p) => {
              const added = picked.includes(p.id);
              return (
                <li key={p.id} className={cn("page-enter group relative flex min-w-0 flex-col overflow-hidden rounded-2xl border bg-surface shadow-card transition-shadow hover:shadow-pop", added ? "border-primary ring-2 ring-primary/30" : "border-line")}>
                  <div className="relative aspect-[4/5] overflow-hidden bg-muted sm:aspect-[4/3]">
                    {p.image
                      ? <Image src={p.image} alt={p.name} fill sizes="(min-width: 1024px) 360px, 50vw" className="object-cover transition-transform duration-700 group-hover:scale-105 motion-reduce:transform-none" />
                      : <Package className="absolute inset-0 m-auto size-8 text-sage" />}
                    {p.category && <span className="absolute start-2 top-2 max-w-[80%] truncate rounded-full bg-surface/90 px-2.5 py-1 text-[11px] font-semibold backdrop-blur sm:start-3 sm:top-3 sm:px-3 sm:text-xs">{p.category}</span>}
                    {inquiries && (
                      <button type="button" aria-pressed={added} aria-label={`${t(added ? "catalog.added" : "catalog.addToQuote")}: ${p.name}`} onClick={() => toggle(p.id)}
                        className={cn("absolute bottom-2 end-2 z-10 flex h-11 min-w-11 items-center justify-center gap-2 rounded-full text-sm font-semibold shadow-pop sm:bottom-3 sm:end-3 sm:px-4", added ? "bg-primary text-white" : "bg-surface text-ink hover:bg-primary-soft")}>
                        {added ? <Check className="size-5 sm:size-4" /> : <Plus className="size-5 sm:size-4" />}<span className="max-sm:hidden">{t(added ? "catalog.added" : "catalog.addToQuote")}</span>
                      </button>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col p-3 sm:p-5">
                    {/* the title link covers the whole card */}
                    <h3 className="font-display text-[15px] font-semibold leading-snug sm:text-xl"><Link href={`/c/${slug}/p/${p.id}`} className="after:absolute after:inset-0">{p.name}</Link></h3>
                    <p className="mt-1 line-clamp-2 text-[13px] text-ink-soft max-sm:hidden"><bdi>{p.description}</bdi></p>
                    <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-ink-soft sm:mt-3 sm:text-xs">
                      <span>{p.moqLabel}</span>
                      <span className="inline-flex items-center gap-1.5 max-sm:hidden"><Clock className="size-3.5" />{p.leadLabel}</span>
                    </p>
                    <div className="mt-auto pt-2 sm:pt-4">
                      {p.price ? <span className="tabular text-sm font-bold text-primary-strong sm:text-lg">{p.price}</span> : <span className="text-xs font-medium text-ink-soft">{t("catalog.priceOnRequest")}</span>}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {inquiries && items.length > 0 && (
        <section ref={form} id="inquiry" aria-labelledby="inquiry-title" className="mt-14 grid scroll-mt-4 gap-8 rounded-3xl border border-line bg-surface p-5 sm:p-8 lg:grid-cols-[1fr_1.6fr]">
          <div>
            <h2 id="inquiry-title" className="font-display text-3xl font-semibold tracking-tight">{t("catalog.requestQuote")}</h2>
            <p className="mt-2 text-ink-soft">{t("catalog.inquiryHint")}</p>
            <ol className="mt-6 space-y-5">
              {([1, 2, 3] as const).map((n) => (
                <li key={n} className="flex gap-3">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-sm font-semibold text-primary-strong">{n}</span>
                  <div><p className="font-semibold">{t(`catalog.step${n}Title`)}</p><p className="text-[13px] text-ink-soft">{t(`catalog.step${n}Body`)}</p></div>
                </li>
              ))}
            </ol>
          </div>
          <InquiryForm slug={slug} picked={picked} onUnpick={(id) => setPicked((list) => list.filter((x) => x !== id))}
            products={items.map(({ id, name, unit, moq }) => ({ id, name, unit, moq }))} />
        </section>
      )}

      {inquiries && picked.length > 0 && !atForm && (
        <div className="fixed inset-x-3 bottom-3 z-30 mx-auto flex max-w-md items-center gap-3 rounded-full bg-ink py-2 pe-2 ps-5 text-white shadow-pop">
          <ShoppingBag className="size-4 shrink-0" />
          <span role="status" className="me-auto text-sm font-medium">{t("catalog.selected", { count: picked.length })}</span>
          <button type="button" onClick={() => setPicked([])} aria-label={t("catalog.clear")} className="flex size-9 items-center justify-center rounded-full hover:bg-white/10"><X className="size-4" /></button>
          <a href="#inquiry" className="flex h-9 items-center gap-1.5 rounded-full bg-surface px-4 text-sm font-semibold text-ink">{t("catalog.quote")}<ArrowRight className="size-4 rtl:rotate-180" /></a>
        </div>
      )}
    </>
  );
}
