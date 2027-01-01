import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Card, CardBody } from "@/components/ui/card";
import { Details, LinkButton } from "@/components/shared/blocks";
import { PageHeader } from "@/components/shared/page-header";
import { formatMoney, formatNumber } from "@/lib/formatters";
import { alternates, localizedUrl } from "@/lib/utils/seo";
import { mediaUrl } from "@/lib/utils/storage";
import { appUrl } from "@/lib/supabase/env";
import { CatalogFooter, CatalogHeader } from "@/features/catalog/header";
import { getCatalog } from "@/features/catalog/queries";

type Props = { params: Promise<{ locale: string; slug: string; id: string }> };
const absolute = (url: string) => (url.startsWith("/") ? `${appUrl}${url}` : url);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug, id } = await params;
  const catalog = await getCatalog(slug);
  const product = catalog?.products.find((p) => p.id === id);
  if (!catalog || !product) return { robots: { index: false } };
  const title = `${product.name} · ${catalog.organization.name}`;
  const description = (product.short_description ?? product.description ?? product.name).slice(0, 160);
  const image = mediaUrl(product.images[0]);
  return { title, description, alternates: alternates(locale, `/c/${slug}/p/${id}`), openGraph: { title, description, images: image ? [absolute(image)] : undefined } };
}

export default async function PublicProductPage({ params }: Props) {
  const { slug, id } = await params;
  const catalog = await getCatalog(slug);
  const p = catalog?.products.find((x) => x.id === id);
  if (!catalog || !p) notFound();
  const t = await getTranslations();
  const locale = await getLocale();
  const unit = t.has(`units.${p.unit}`) ? t(`units.${p.unit}`) : p.unit;
  // Product structured data requires an offer, so it is emitted only when prices are public.
  const jsonLd = p.price !== null && p.currency ? {
    "@context": "https://schema.org", "@type": "Product", name: p.name, description: p.short_description ?? undefined,
    image: p.images.map((i) => absolute(mediaUrl(i)!)), brand: { "@type": "Organization", name: catalog.organization.name },
    offers: { "@type": "Offer", price: p.price, priceCurrency: p.currency, url: localizedUrl(locale, `/c/${slug}/p/${id}`) },
  } : null;

  return (
    <div className="min-h-screen">
      <CatalogHeader organization={catalog.organization} />
      {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />}
      <main className="mx-auto max-w-6xl px-4 py-8">
        <PageHeader title={p.name} description={p.short_description ?? undefined} breadcrumbs={[{ label: catalog.organization.name, href: `/c/${slug}` }, { label: p.name }]} />
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <div className="space-y-3">
            {p.images.map((image, i) => (
              <div key={image} className={`relative overflow-hidden rounded-xl border border-line ${i === 0 ? "aspect-[4/3]" : "aspect-[16/9]"}`}>
                <Image src={mediaUrl(image)!} alt={`${p.name} ${i + 1}`} fill priority={i === 0} sizes="(min-width: 1024px) 560px, 100vw" className="object-cover" />
              </div>
            ))}
          </div>
          <Card><CardBody className="space-y-5">
            <p className="tabular text-2xl font-semibold">{p.price !== null && p.currency ? `${formatMoney(p.price, p.currency, locale)} / ${unit}` : t("catalog.priceOnRequest")}</p>
            <Details items={[
              [t("product.moq"), `${formatNumber(p.moq, locale)} ${unit}`], [t("product.lead_time_days"), t("product.days", { count: p.lead_time_days })],
              [t("product.category_id"), p.category], [t("product.origin"), p.origin],
              ...p.specifications.map((s) => [s.label, s.value] as [string, string]),
            ]} />
            {p.description && <p className="whitespace-pre-line"><bdi>{p.description}</bdi></p>}
            {catalog.inquiries_enabled && <LinkButton href={`/c/${slug}?product=${p.id}#inquiry`}>{t("catalog.requestQuote")}</LinkButton>}
          </CardBody></Card>
        </div>
      </main>
      <CatalogFooter organization={catalog.organization} />
    </div>
  );
}
