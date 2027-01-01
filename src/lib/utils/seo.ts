import { appUrl } from "@/lib/supabase/env";
import { locales } from "@/lib/i18n/routing";

export const localizedUrl = (locale: string, path: string) => `${appUrl}${locale === "en" ? "" : `/${locale}`}${path}`;
export const alternates = (locale: string, path: string) => ({
  canonical: localizedUrl(locale, path),
  languages: Object.fromEntries(locales.map((l) => [l, localizedUrl(l, path)])),
});
