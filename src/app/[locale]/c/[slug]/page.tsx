import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ArrowDown, Package } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { buttonStyles } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/blocks";
import { formatMoney, formatNumber } from "@/lib/formatters";
import { Link } from "@/lib/i18n/routing";
import { alternates } from "@/lib/utils/seo";
import { mediaUrl } from "@/lib/utils/storage";
import { CatalogFooter, CatalogHeader } from "@/features/catalog/header";
import { InquiryForm } from "@/features/catalog/inquiry-form";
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
  const categories = [...new Set(catalog.products.map((p) => p.category).filter(Boolean))] as string[];
  const products = category ? catalog.products.filter((p) => p.category === category) : catalog.products;
  const unit = (u: string) => (t.has(`units.${u}`) ? t(`units.${u}`) : u);
  const banner = mediaUrl(catalog.organization.banner_path);

  return (
    <div className="min-h-screen">
      <CatalogHeader organization={catalog.organization} />
      <section className="border-b border-line bg-surface">
        <div className={`mx-auto grid max-w-6xl items-center gap-8 px-4 py-8 ${banner ? "lg:grid-cols-2" : ""}`}>
          <div>
            <h1 className="text-3xl font-semibold tracking-tight md:text-4xl"><bdi>{catalog.headline || t("catalog.defaultHeadline", { name: catalog.organization.name })}</bdi></h1>
            <p className="mt-4 max-w-xl whitespace-pre-line text-ink-soft"><bdi>{catalog.intro || catalog.organization.description}</bdi></p>
            <div className="mt-6 flex flex-wrap gap-2">
              <a href="#products" className={buttonStyles()}>{t("catalog.browse")}<ArrowDown className="size-4" /></a>
              {catalog.inquiries_enabled && <a href="#inquiry" className={buttonStyles({ variant: "outline" })}>{t("catalog.requestQuote")}</a>}
            </div>
          </div>
          {banner && <div className="relative aspect-[16/9] overflow-hidden rounded-xl border border-line"><Image src={banner} alt={catalog.organization.name} fill priority sizes="(min-width: 1024px) 560px, 100vw" className="object-cover" /></div>}
        </div>
      </section>

      <main className="mx-auto max-w-6xl px-4 py-8">
        <div id="products" className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl font-semibold">{t("catalog.products")}</h2>
          {categories.length > 0 && (
            <nav aria-label={t("product.category_id")} className="flex flex-wrap gap-2">
              {[null, ...categories].map((c) => (
                <Link key={c ?? "all"} href={`/c/${slug}${c ? `?category=${encodeURIComponent(c)}` : ""}#products`} aria-current={(category ?? null) === c ? "true" : undefined}
                  className={`flex h-7 items-center rounded-full border px-3 text-xs font-medium ${(category ?? null) === c ? "border-primary bg-primary text-white" : "border-line bg-surface"}`}>
                  {c ?? t("common.all")}
                </Link>
              ))}
            </nav>
          )}
        </div>
        {products.length === 0 ? <Card><EmptyState icon={Package} title={t("catalog.empty")} /></Card> : (
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((p) => (
              <li key={p.id}>
                <Card className="flex h-full flex-col overflow-hidden">
                  <Link href={`/c/${slug}/p/${p.id}`} className="relative block aspect-[4/3] bg-muted">
                    {p.images[0] && <Image src={mediaUrl(p.images[0])!} alt={p.name} fill sizes="(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw" className="object-cover" />}
                  </Link>
                  <div className="flex-1 p-5">
                    <div className="mb-2 flex justify-between gap-2 text-xs"><span className="font-medium text-primary">{p.category}</span><span className="font-mono text-ink-soft">{t("product.moqShort")} {formatNumber(p.moq, locale)} {unit(p.unit)}</span></div>
                    <h3 className="text-base font-semibold"><Link href={`/c/${slug}/p/${p.id}`}>{p.name}</Link></h3>
                    <p className="mt-1 line-clamp-2 text-[13px] text-ink-soft"><bdi>{p.short_description}</bdi></p>
                    <p className="mt-2 text-xs text-ink-soft">{t("catalog.leadTime", { count: p.lead_time_days })}</p>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-line bg-canvas px-5 py-3">
                    <span className="tabular font-semibold">{p.price !== null && p.currency ? `${formatMoney(p.price, p.currency, locale)} / ${unit(p.unit)}` : <span className="text-[13px] font-medium text-ink-soft">{t("catalog.priceOnRequest")}</span>}</span>
                    {catalog.inquiries_enabled && <Link href={`/c/${slug}?product=${p.id}#inquiry`} className={buttonStyles({ size: "sm" })}>{t("catalog.quote")}</Link>}
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        )}
        {catalog.inquiries_enabled && catalog.products.length > 0 && (
          <Card className="mt-10 p-6">
            <div id="inquiry" className="mb-4"><h2 className="text-xl font-semibold">{t("catalog.requestQuote")}</h2><p className="text-[13px] text-ink-soft">{t("catalog.inquiryHint")}</p></div>
            <InquiryForm key={product ?? ""} slug={slug} selected={product} products={catalog.products.map(({ id, name, unit: u, moq }) => ({ id, name, unit: u, moq }))} />
          </Card>
        )}
      </main>
      <CatalogFooter organization={catalog.organization} />
    </div>
  );
}
