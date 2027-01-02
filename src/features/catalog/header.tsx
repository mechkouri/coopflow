import { getLocale, getTranslations } from "next-intl/server";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { buttonStyles } from "@/components/ui/button";
import { countryName } from "@/lib/formatters";
import { mediaUrl } from "@/lib/utils/storage";
import { Link } from "@/lib/i18n/routing";
import type { PublicCatalog } from "./queries";

export async function CatalogHeader({ organization, quote }: { organization: PublicCatalog["organization"]; quote?: boolean }) {
  const t = await getTranslations("catalog");
  const locale = await getLocale();
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-surface/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
        <Link href={`/c/${organization.slug}`} className="flex min-w-0 items-center gap-3">
          {organization.logo_path
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={mediaUrl(organization.logo_path)!} alt="" className="size-10 rounded-full object-cover" />
            : <span className="flex size-10 items-center justify-center rounded-full bg-primary text-sm font-semibold text-white">{organization.name.slice(0, 2).toUpperCase()}</span>}
          <span><span className="block text-lg font-semibold">{organization.name}</span><span className="block text-xs text-ink-soft">{[organization.city, countryName(organization.country, locale), t("b2b")].filter(Boolean).join(" · ")}</span></span>
        </Link>
        <div className="flex items-center gap-2">
          {quote && <Link href={`/c/${organization.slug}#inquiry`} className={buttonStyles({ className: "rounded-full max-sm:hidden" })}>{t("requestQuote")}</Link>}
          <LanguageSwitcher />
        </div>
      </div>
    </header>
  );
}

export async function CatalogFooter({ organization }: { organization: PublicCatalog["organization"] }) {
  const t = await getTranslations("catalog");
  return (
    <footer className="border-t border-line bg-surface">
      <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-3 px-4 py-6 text-[13px] text-ink-soft">
        <div className="space-y-0.5">
          <p>{[organization.name, organization.address].filter(Boolean).join(" · ")}</p>
          <p className="flex flex-wrap gap-3">
            {organization.contact_email && <a href={`mailto:${organization.contact_email}`} className="text-primary">{organization.contact_email}</a>}
            {organization.contact_phone && <a href={`tel:${organization.contact_phone}`} className="text-primary" dir="ltr">{organization.contact_phone}</a>}
            {organization.website && <a href={organization.website} rel="noreferrer noopener" target="_blank" className="text-primary">{organization.website.replace(/^https?:\/\//, "")}</a>}
          </p>
        </div>
        <p>{t("poweredBy")} <span className="font-semibold text-primary">CoopFlow</span></p>
      </div>
    </footer>
  );
}
