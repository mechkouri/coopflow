"use client";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { CornerDownLeft, Factory, Package, ReceiptText, Search, UserPlus, Users, type LucideIcon } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/fields";
import { useRouter } from "@/lib/i18n/routing";
import { quickSearch, type SearchHit } from "@/features/search/actions";
import { cn } from "@/lib/utils/cn";

export type Command = { href: string; label: string; icon: LucideIcon; group: string };
const hitIcons = { products: Package, orders: ReceiptText, buyers: Users, production: Factory };
export const actionIcons = { product: Package, order: ReceiptText, buyer: UserPlus, batch: Factory };

/** Ctrl/Cmd+K: jump to any page, start a task or find a record without leaving the keyboard. */
export function CommandMenu({ open, onOpenChange, commands }: { open: boolean; onOpenChange: (open: boolean) => void; commands: Command[] }) {
  const t = useTranslations();
  const router = useRouter();
  const [term, setTerm] = useState("");
  const [found, setFound] = useState<{ term: string; hits: SearchHit[] }>({ term: "", hits: [] });
  const [active, setActive] = useState(0);
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); onOpenChange(!open); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  const query = term.trim();
  useEffect(() => {
    if (!open || query.length < 2) return;
    let stale = false;
    const timer = setTimeout(async () => {
      const hits = await quickSearch(query);
      if (!stale) setFound({ term: query, hits });
    }, 180);
    return () => { stale = true; clearTimeout(timer); };
  }, [query, open]);

  const matches = commands.filter((c) => c.label.toLocaleLowerCase().includes(query.toLocaleLowerCase()));
  const records: Command[] = found.term === query ? found.hits.map((h) => ({ href: h.href, label: h.detail ? `${h.label} · ${h.detail}` : h.label, icon: hitIcons[h.group], group: t(`nav.${h.group}`) })) : [];
  const items = [...matches, ...records];
  const current = Math.min(active, Math.max(0, items.length - 1));

  const close = (next: boolean) => { onOpenChange(next); if (!next) { setTerm(""); setActive(0); } };
  const go = (item?: Command) => { if (!item) return; close(false); router.push(item.href); };

  const move = (delta: number) => {
    const next = (current + delta + items.length) % Math.max(1, items.length);
    setActive(next);
    list.current?.querySelector(`[data-index="${next}"]`)?.scrollIntoView({ block: "nearest" });
  };

  return (
    <Dialog open={open} onOpenChange={close} title={t("command.title")}>
      <div className="relative">
        <Search className="pointer-events-none absolute start-3 top-3 size-4 text-ink-soft" />
        <Input autoFocus value={term} onChange={(e) => { setTerm(e.target.value); setActive(0); }} placeholder={t("nav.search")} aria-label={t("nav.search")}
          role="combobox" aria-expanded aria-controls="command-list" aria-activedescendant={items.length ? `command-${current}` : undefined} className="ps-9"
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") { e.preventDefault(); move(1); }
            else if (e.key === "ArrowUp") { e.preventDefault(); move(-1); }
            else if (e.key === "Enter") { e.preventDefault(); go(items[current]); }
          }} />
      </div>
      <ul ref={list} id="command-list" role="listbox" aria-label={t("command.title")} className="mt-3 max-h-[46vh] overflow-y-auto">
        {items.map((item, i) => (
          <li key={item.href} role="presentation">
            {item.group !== items[i - 1]?.group && <p className="px-3 pb-1 pt-3 text-xs font-medium text-ink-soft">{item.group}</p>}
            <button type="button" id={`command-${i}`} data-index={i} role="option" aria-selected={i === current} tabIndex={-1}
              onMouseMove={() => setActive(i)} onClick={() => go(item)}
              className={cn("flex h-10 w-full items-center gap-3 rounded-md px-3 text-start", i === current && "bg-primary-soft")}>
              <item.icon className="size-4 shrink-0 text-primary" /><span className="flex-1 truncate">{item.label}</span>
              {i === current && <CornerDownLeft className="size-3 text-ink-soft rtl:-scale-x-100" />}
            </button>
          </li>
        ))}
      </ul>
      {!items.length && <p className="py-6 text-center text-ink-soft">{t("search.none")}</p>}
      <p className="mt-3 border-t border-line pt-3 text-xs text-ink-soft max-md:hidden">{t("command.hint")}</p>
    </Dialog>
  );
}
