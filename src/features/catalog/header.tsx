import { Globe, Mail, MessageCircle, Phone } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { buttonStyles } from "@/components/ui/button";
import { countryName } from "@/lib/formatters";
import { mediaUrl } from "@/lib/utils/storage";
import { whatsappLink } from "@/lib/utils/whatsapp";
import { Link } from "@/lib/i18n/routing";
import type { PublicCatalog } from "./queries";

export async function CatalogHeader({ organization, quote }: { organization: PublicCatalog["organization"]; quote?: boolean }) {
  const t = await getTranslations("catalog");
  const locale = await getLocale();
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-surface/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
        <Link href={`/c/${organization.slug}`} className="flex min-w-0 items-center gap-3">
          {organization.logo_path
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={mediaUrl(organization.logo_path)!} alt="" className="size-10 rounded-full object-cover" />
            : <span className="flex size-10 items-center justify-center rounded-full bg-primary text-sm font-semibold text-white">{organization.name.slice(0, 2).toUpperCase()}</span>}
          <span className="min-w-0"><span className="block truncate font-display text-lg font-semibold">{organization.name}</span><span className="block truncate text-xs text-ink-soft">{[organization.city, countryName(organization.country, locale), t("b2b")].filter(Boolean).join(" · ")}</span></span>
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
  const t = await getTranslations();
  const locale = await getLocale();
  const whatsapp = organization.contact_phone ? whatsappLink(t("catalog.whatsappHello"), organization.contact_phone, organization.country) : null;
  const contacts = [
    ...(whatsapp ? [{ icon: MessageCircle, label: t("share.whatsapp"), href: whatsapp }] : []),
    ...(organization.contact_phone ? [{ icon: Phone, label: organization.contact_phone, href: `tel:${organization.contact_phone}` }] : []),
    ...(organization.contact_email ? [{ icon: Mail, label: organization.contact_email, href: `mailto:${organization.contact_email}` }] : []),
    ...(organization.website ? [{ icon: Globe, label: organization.website.replace(/^https?:\/\//, ""), href: organization.website }] : []),
  ];
  return (
    <footer className="zellige mt-16 rounded-t-[2rem] bg-[#10261e] text-white">
      <div className="mx-auto max-w-6xl px-5 pb-28 pt-12 sm:pb-10">
        <p className="font-display text-3xl font-semibold leading-tight sm:text-5xl">{organization.name}</p>
        <p className="mt-3 text-sm text-white/65">{[organization.address, organization.city, countryName(organization.country, locale)].filter(Boolean).join(" · ")}</p>
        {contacts.length > 0 && (
          <ul className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            {contacts.map(({ icon: Icon, label, href }) => (
              <li key={href}>
                <a href={href} {...(href.startsWith("http") ? { target: "_blank", rel: "noreferrer noopener" } : {})} className="flex h-12 items-center gap-3 rounded-full border border-white/20 px-5 text-sm font-medium hover:bg-white/10">
                  <Icon className="size-4 shrink-0 text-[#f0a878]" /><bdi className="truncate">{label}</bdi>
                </a>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-10 flex flex-wrap items-center gap-2 border-t border-white/15 pt-6 text-xs text-white/60">{t("catalog.poweredBy")} <span dir="ltr" className="font-display text-base font-semibold text-white">CoopFlow</span></p>
      </div>
    </footer>
  );
}
