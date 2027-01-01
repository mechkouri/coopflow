import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Noto_Sans_Arabic } from "next/font/google";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Toaster } from "sonner";
import { dirOf, routing } from "@/lib/i18n/routing";
import { appUrl } from "@/lib/supabase/env";
import "../globals.css";

const inter = Inter({ subsets: ["latin", "latin-ext"], variable: "--font-inter" });
const arabic = Noto_Sans_Arabic({ subsets: ["arabic"], variable: "--font-arabic" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains" });

export const viewport: Viewport = { themeColor: "#236B50" };

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: hasLocale(routing.locales, locale) ? locale : "en", namespace: "brand" });
  return { metadataBase: new URL(appUrl), title: { default: `CoopFlow — ${t("tagline")}`, template: "%s · CoopFlow" }, description: t("description") };
}

export default async function LocaleLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  return (
    <html lang={locale} dir={dirOf(locale)} className={`${inter.variable} ${arabic.variable} ${mono.variable}`}>
      <body>
        <NextIntlClientProvider>
          {children}
          <Toaster position={locale === "ar" ? "bottom-left" : "bottom-right"} dir={dirOf(locale)} richColors />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
