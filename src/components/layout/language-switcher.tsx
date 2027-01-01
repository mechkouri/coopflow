"use client";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Select } from "@/components/ui/fields";
import { locales, usePathname, useRouter } from "@/lib/i18n/routing";

const names = { en: "English", fr: "Français", ar: "العربية" };

function Switcher() {
  const t = useTranslations("common");
  const locale = useLocale();
  const pathname = usePathname();
  const params = useSearchParams();
  const router = useRouter();
  return (
    <Select aria-label={t("language")} value={locale} className="h-8 w-auto text-xs font-medium"
      onChange={(e) => router.replace(`${pathname}${params.size ? `?${params}` : ""}`, { locale: e.target.value })}>
      {locales.map((l) => <option key={l} value={l}>{names[l]}</option>)}
    </Select>
  );
}
export const LanguageSwitcher = () => <Suspense><Switcher /></Suspense>;
