import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { Logo } from "@/components/shared/logo";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { Link } from "@/lib/i18n/routing";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const t = await getTranslations();
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="flex flex-col px-6 py-6">
        <div className="flex items-center justify-between"><Link href="/"><Logo /></Link><LanguageSwitcher /></div>
        <main className="m-auto w-full max-w-sm py-10">{children}</main>
      </div>
      <aside className="relative hidden lg:block">
        <Image src="/images/hero/workshop.jpg" alt={t("auth.heroAlt")} fill priority sizes="50vw" className="object-cover" />
        <div className="absolute inset-x-6 bottom-6 rounded-xl bg-surface/95 p-5">
          <p className="text-lg font-semibold">{t("brand.tagline")}</p>
          <p className="mt-1 text-[13px] text-ink-soft">{t("brand.description")}</p>
        </div>
      </aside>
    </div>
  );
}
