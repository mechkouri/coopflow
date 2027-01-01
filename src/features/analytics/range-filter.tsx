"use client";
import { useTranslations } from "next-intl";
import { useRouter, usePathname, Link } from "@/lib/i18n/routing";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/fields";
import { cn } from "@/lib/utils/cn";
import { ranges } from "./range";

export function RangeFilter({ range, from, to }: { range: string; from: string; to: string }) {
  const t = useTranslations("range");
  const pathname = usePathname();
  const router = useRouter();
  return (
    <div className="mb-6 flex flex-wrap items-center gap-2">
      {ranges.map((r) => (
        <Link key={r} href={`${pathname}?range=${r}`} aria-current={range === r ? "true" : undefined}
          className={cn("flex h-7 items-center rounded-full border px-3 text-xs font-medium", range === r ? "border-primary bg-primary text-white" : "border-line bg-surface hover:bg-muted")}>
          {t(r)}
        </Link>
      ))}
      {range === "custom" && (
        <form className="flex flex-wrap items-center gap-2" onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          router.push(`${pathname}?range=custom&from=${data.get("from")}&to=${data.get("to")}`);
        }}>
          <Input type="date" name="from" defaultValue={from} required aria-label={t("from")} className="h-8 w-40" />
          <Input type="date" name="to" defaultValue={to} required aria-label={t("to")} className="h-8 w-40" />
          <Button type="submit" size="sm" variant="outline">{t("apply")}</Button>
        </form>
      )}
    </div>
  );
}
