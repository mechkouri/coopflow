import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ArrowDown, Clock, MapPin, MessageCircle, Package } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { buttonStyles } from "@/components/ui/button";
import { countryName, formatMoney, formatNumber } from "@/lib/formatters";
import { alternates } from "@/lib/utils/seo";
import { mediaUrl } from "@/lib/utils/storage";
import { localize } from "@/lib/utils/translate";
import { whatsappLink } from "@/lib/utils/whatsapp";
import { CatalogBrowser } from "@/features/catalog/browser";
import { CatalogFooter, CatalogHeader } from "@/features/catalog/header";
import { getCatalog } from "@/features/catalog/queries";

type Props = { params: Promise<{ locale: string; slug: string }>; searchParams: Promise<{ category?: string; product?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const catalog = await getCatalog(slug);
  if (!catalog) return { robots: { index: false } };
  const title = catalog.organization.name;
  const description = (catalog.intro ?? catalog.organization.description ?? catalog.headline ?? title).slice(0, 160);
  const image = mediaUrl(catalog.organization.banner_path);
  return { title, description, alternates: alternates(locale, `/c/${slug}`), openGraph: { title, description, type: "website", images: image ? [image] : undefined } };
}

export default async function CatalogPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const catalog = await getCatalog(slug);
  if (!catalog) notFound();
  const { category, product } = await searchParams;
  const t = await getTranslations();
  const locale = await getLocale();
  const { organization } = catalog;
  const unit = (u: string) => (t.has(`units.${u}`) ? t(`units.${u}`) : u);
  const banner = mediaUrl(organization.banner_path);
  const items = catalog.products.map((raw) => localize(raw, locale)).map((p) => ({
    id: p.id, name: p.name, description: p.short_description, category: p.category, image: mediaUrl(p.images[0]), unit: p.unit, moq: p.moq,
    moqLabel: `${t("product.moqShort")} ${formatNumber(p.moq, locale)} ${unit(p.unit)}`,
    leadLabel: t("catalog.leadTime", { count: p.lead_time_days }),
    price: p.price !== null && p.currency ? `${formatMoney(p.price, p.currency, locale)} / ${unit(p.unit)}` : null,
  }));
  const facts = [
    { icon: MapPin, label: [organization.city, countryName(organization.country, locale)].filter(Boolean).join(", ") },
    ...(items.length ? [
      { icon: Package, label: t("catalog.productCount", { count: items.length }) },
      { icon: Clock, label: t("catalog.readyFrom", { count: Math.min(...catalog.products.map((p) => p.lead_time_days)) }) },
    ] : []),
  ];
  // Only a number the cooperative chose to show, and only when its country code is certain.
  const whatsapp = organization.contact_phone ? whatsappLink(t("catalog.whatsappHello"), organization.contact_phone, organization.country) : null;

  return (
    <div className="min-h-screen">
      <CatalogHeader organization={organization} quote={catalog.inquiries_enabled && items.length > 0} />
      <main>
        <section className="zellige relative isolate flex min-h-[78svh] flex-col justify-end overflow-hidden rounded-b-[2rem] bg-[#10261e] text-white sm:min-h-[560px]">
          {banner && <Image src={banner} alt="" fill priority sizes="100vw" className="-z-10 object-cover" />}
          <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#10261e] via-[#10261e]/60 to-transparent" />
          <div className="page-enter mx-auto w-full max-w-6xl px-5 pb-10 pt-24">
          <h1 className="max-w-3xl font-display text-[2.75rem] font-semibold leading-[1.05] tracking-tight sm:text-7xl"><bdi>{catalog.headline || t("catalog.defaultHeadline", { name: organization.name })}</bdi></h1>
          <p className="mt-4 max-w-xl whitespace-pre-line text-white/85 sm:text-base"><bdi>{catalog.intro || organization.description}</bdi></p>
          <ul className="mt-5 flex flex-wrap gap-2">
            {facts.map(({ icon: Icon, label }) => (
              <li key={label} className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-medium backdrop-blur-sm"><Icon className="size-3.5" />{label}</li>
            ))}
          </ul>
          <div className="mt-6 flex flex-wrap gap-3">
            <a href="#products" className={buttonStyles({ className: "rounded-full bg-white !text-ink hover:bg-muted" })}>{t("catalog.browse")}<ArrowDown className="size-4" /></a>
            {whatsapp && <a href={whatsapp} target="_blank" rel="noreferrer" className={buttonStyles({ variant: "ghost", className: "rounded-full border border-white/50 !text-white hover:bg-white/10" })}><MessageCircle className="size-4" />{t("share.whatsapp")}</a>}
          </div>
          </div>
        </section>
        <div className="mx-auto max-w-6xl px-4 pt-10">
          <CatalogBrowser slug={slug} items={items} inquiries={catalog.inquiries_enabled} initialCategory={category} initialProduct={product} />
        </div>
      </main>
      <CatalogFooter organization={organization} />
    </div>
  );
}
