import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Clock, MessageCircle, Package } from "lucide-react";
import { buttonStyles } from "@/components/ui/button";
import { Details, LinkButton } from "@/components/shared/blocks";
import { formatMoney, formatNumber } from "@/lib/formatters";
import { Link } from "@/lib/i18n/routing";
import { alternates, localizedUrl } from "@/lib/utils/seo";
import { whatsappLink } from "@/lib/utils/whatsapp";
import { mediaUrl } from "@/lib/utils/storage";
import { localize } from "@/lib/utils/translate";
import { appUrl } from "@/lib/supabase/env";
import { CatalogFooter, CatalogHeader } from "@/features/catalog/header";
import { getCatalog } from "@/features/catalog/queries";

type Props = { params: Promise<{ locale: string; slug: string; id: string }> };
const absolute = (url: string) => (url.startsWith("/") ? `${appUrl}${url}` : url);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug, id } = await params;
  const catalog = await getCatalog(slug);
  const found = catalog?.products.find((p) => p.id === id);
  const product = found && localize(found, locale);
  if (!catalog || !product) return { robots: { index: false } };
  const title = `${product.name} · ${catalog.organization.name}`;
  const description = (product.short_description ?? product.description ?? product.name).slice(0, 160);
  const image = mediaUrl(product.images[0]);
  return { title, description, alternates: alternates(locale, `/c/${slug}/p/${id}`), openGraph: { title, description, images: image ? [absolute(image)] : undefined } };
}

export default async function PublicProductPage({ params }: Props) {
  const { slug, id } = await params;
  const catalog = await getCatalog(slug);
  const found = catalog?.products.find((x) => x.id === id);
  if (!catalog || !found) notFound();
  const t = await getTranslations();
  const locale = await getLocale();
  const p = localize(found, locale);
  const unit = t.has(`units.${p.unit}`) ? t(`units.${p.unit}`) : p.unit;
  // Product structured data requires an offer, so it is emitted only when prices are public.
  const jsonLd = p.price !== null && p.currency ? {
    "@context": "https://schema.org", "@type": "Product", name: p.name, description: p.short_description ?? undefined,
    image: p.images.map((i) => absolute(mediaUrl(i)!)), brand: { "@type": "Organization", name: catalog.organization.name },
    offers: { "@type": "Offer", price: p.price, priceCurrency: p.currency, url: localizedUrl(locale, `/c/${slug}/p/${id}`) },
  } : null;

  const { organization } = catalog;
  const money = (price: number | null, currency: string | null, u: string) => (price !== null && currency ? `${formatMoney(price, currency, locale)} / ${t.has(`units.${u}`) ? t(`units.${u}`) : u}` : t("catalog.priceOnRequest"));
  const whatsapp = organization.contact_phone
    ? whatsappLink(`${t("catalog.whatsappHello")} ${p.name}: ${localizedUrl(locale, `/c/${slug}/p/${id}`)}`, organization.contact_phone, organization.country) : null;
  // same category first
  const more = catalog.products.filter((x) => x.id !== p.id).sort((a, b) => Number(b.category === p.category) - Number(a.category === p.category)).slice(0, 3).map((x) => localize(x, locale));
  const details = [
    [t("product.category_id"), p.category], [t("product.origin"), p.origin],
    ...p.specifications.map((s) => [s.label, s.value] as [string, string]),
  ] as [string, string | null][];

  return (
    <div className="min-h-screen">
      <CatalogHeader organization={organization} quote={catalog.inquiries_enabled} />
      {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />}
      <main className="mx-auto max-w-6xl px-4 py-6">
        <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap gap-2 text-[13px] text-ink-soft">
          <Link href={`/c/${slug}`} className="text-primary">{organization.name}</Link><span aria-hidden="true">/</span><span>{p.name}</span>
        </nav>
        <div className="grid items-start gap-8 lg:grid-cols-[1.2fr_1fr]">
          {/* phones swipe through the photos; wider screens see them as a grid */}
          <div className="no-scrollbar flex min-w-0 snap-x snap-mandatory gap-3 overflow-x-auto lg:grid lg:grid-cols-2 lg:overflow-visible">
            {p.images.length === 0 && <div className="relative aspect-square w-full shrink-0 rounded-3xl bg-muted lg:col-span-2"><Package className="absolute inset-0 m-auto size-10 text-sage" /></div>}
            {p.images.map((image, i) => (
              <div key={image} className={`relative aspect-square shrink-0 snap-center overflow-hidden rounded-3xl bg-muted lg:w-auto ${p.images.length > 1 ? "w-[86%]" : "w-full"} ${i === 0 ? "lg:col-span-2 lg:aspect-[4/3]" : "lg:aspect-[4/3]"}`}>
                <Image src={mediaUrl(image)!} alt={i === 0 ? p.name : `${p.name} ${i + 1}`} fill priority={i === 0} sizes="(min-width: 1024px) 620px, 90vw" className="object-cover" />
              </div>
            ))}
          </div>
          <div className="space-y-6 rounded-3xl border border-line bg-surface p-6 lg:sticky lg:top-20">
            <div>
              {p.category && <p className="mb-2 text-xs font-semibold text-primary">{p.category}</p>}
              <h1 className="font-display text-4xl font-semibold leading-tight tracking-tight">{p.name}</h1>
              {p.short_description && <p className="mt-2 text-ink-soft"><bdi>{p.short_description}</bdi></p>}
            </div>
            <p className="tabular text-2xl font-semibold">{money(p.price, p.currency, p.unit)}</p>
            <div className="grid grid-cols-2 gap-3">
              {[
                { icon: Package, label: t("product.moq"), value: `${formatNumber(p.moq, locale)} ${unit}` },
                { icon: Clock, label: t("product.lead_time_days"), value: t("product.days", { count: p.lead_time_days }) },
              ].map(({ icon: Icon, label, value }) => (
                <div key={label} className="rounded-2xl bg-muted p-4"><Icon className="mb-2 size-4 text-primary" /><p className="text-xs text-ink-soft">{label}</p><p className="font-semibold">{value}</p></div>
              ))}
            </div>
            <div className="flex flex-col gap-2">
              {catalog.inquiries_enabled && <LinkButton href={`/c/${slug}?product=${p.id}#inquiry`}>{t("catalog.requestQuote")}</LinkButton>}
              {whatsapp && <a href={whatsapp} target="_blank" rel="noreferrer" className={buttonStyles({ variant: "outline" })}><MessageCircle className="size-4" />{t("share.whatsapp")}</a>}
            </div>
            {p.description && <p className="whitespace-pre-line"><bdi>{p.description}</bdi></p>}
            <Details items={details} />
          </div>
        </div>
        {more.length > 0 && (
          <section className="mt-14">
            <h2 className="mb-4 font-display text-2xl font-semibold">{t("catalog.moreProducts")}</h2>
            <ul className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-4 sm:px-0">
              {more.map((x) => (
                <li key={x.id} className="w-[62%] shrink-0 snap-start sm:w-auto">
                  <Link href={`/c/${slug}/p/${x.id}`} className="group block overflow-hidden rounded-2xl border border-line bg-surface hover:shadow-pop">
                    <span className="relative block aspect-[4/3] bg-muted">{x.images[0] && <Image src={mediaUrl(x.images[0])!} alt="" fill sizes="(min-width: 640px) 33vw, 100vw" className="object-cover" />}</span>
                    <span className="block p-4"><span className="block font-semibold group-hover:text-primary">{x.name}</span><span className="tabular block text-[13px] text-ink-soft">{money(x.price, x.currency, x.unit)}</span></span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
      {catalog.inquiries_enabled && (
        <div className="fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-30 flex items-center gap-3 rounded-full border border-line bg-surface/95 py-2 pe-2 ps-5 shadow-pop backdrop-blur lg:hidden">
          <span className="tabular me-auto min-w-0 truncate text-sm font-bold">{money(p.price, p.currency, p.unit)}</span>
          <LinkButton href={`/c/${slug}?product=${p.id}#inquiry`}>{t("catalog.quote")}</LinkButton>
        </div>
      )}
      <CatalogFooter organization={organization} />
    </div>
  );
}
