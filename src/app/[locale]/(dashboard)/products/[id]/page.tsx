import Image from "next/image";
import { Archive, ArchiveRestore, ImageOff, Pencil, Star, Trash2 } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { Details, EmptyState, LinkButton } from "@/components/shared/blocks";
import { ActionButton } from "@/components/shared/action-button";
import { UploadForm } from "@/components/shared/upload-form";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Pill, statusTone } from "@/components/ui/status";
import { requireOrg } from "@/lib/auth/context";
import { formatMoney, formatNumber } from "@/lib/formatters";
import { mediaUrl } from "@/lib/utils/storage";
import { uuid } from "@/lib/validations/common";
import { addProductImage, deleteProduct, makePrimaryImage, removeProductImage, setProductStatus } from "@/features/products/actions";
import { CostCard } from "@/features/costs/card";
import type { Spec } from "@/features/products/schemas";

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  const { supabase, org, can } = await requireOrg();
  const t = await getTranslations();
  const locale = await getLocale();
  const { data: p } = await supabase.from("products").select("*, product_images(id, path, position), categories(name)").eq("id", id).eq("organization_id", org.id).maybeSingle();
  if (!p) notFound();
  const { data: stock } = await supabase.from("product_stock").select("quantity, is_low").eq("product_id", p.id).maybeSingle();
  const images = [...p.product_images].sort((a, b) => a.position - b.position);
  const unit = t.has(`units.${p.unit}`) ? t(`units.${p.unit}`) : p.unit;
  const write = can("products.write");

  return (
    <>
      <PageHeader title={p.name} description={p.sku} breadcrumbs={[{ label: t("product.title"), href: "/products" }, { label: p.name }]} actions={write && (
        <>
          <LinkButton href={`/products/${p.id}/edit`} variant="outline"><Pencil className="size-4" />{t("common.edit")}</LinkButton>
          {p.status === "archived"
            ? <ActionButton variant="outline" action={setProductStatus.bind(null, [p.id], "active")}><ArchiveRestore className="size-4" />{t("product.restore")}</ActionButton>
            : <ActionButton variant="outline" confirm={{ title: t("product.archiveTitle"), description: t("product.archiveBody") }} action={setProductStatus.bind(null, [p.id], "archived")}><Archive className="size-4" />{t("product.archive")}</ActionButton>}
          {can("products.delete") && <ActionButton variant="danger" confirm={{ title: t("product.deleteTitle"), description: t("product.deleteBody") }} action={deleteProduct.bind(null, p.id)} redirectTo="/products"><Trash2 className="size-4" />{t("common.delete")}</ActionButton>}
        </>
      )} />
      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <Card>
          <CardHeader title={t("product.gallery")} />
          <CardBody className="space-y-4">
            {images.length ? (
              <>
                <div className="relative aspect-[16/10] overflow-hidden rounded-lg border border-line">
                  <Image src={mediaUrl(images[0].path)!} alt={p.name} fill sizes="(min-width: 1024px) 600px, 100vw" className="object-cover" />
                </div>
                <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4">
                  {images.map((img, i) => (
                    <li key={img.id} className="space-y-1">
                      <div className="relative aspect-square overflow-hidden rounded-md border border-line">
                        <Image src={mediaUrl(img.path)!} alt={`${p.name} ${i + 1}`} fill sizes="140px" className="object-cover" />
                      </div>
                      {write && (
                        <div className="flex justify-center gap-1">
                          {i > 0 && <ActionButton size="icon" variant="ghost" action={makePrimaryImage.bind(null, img.id)}><Star className="size-4" /><span className="sr-only">{t("product.makePrimary")}</span></ActionButton>}
                          <ActionButton size="icon" variant="ghost" confirm={{ title: t("product.removeImage") }} action={removeProductImage.bind(null, img.id)}><Trash2 className="size-4" /><span className="sr-only">{t("product.removeImage")}</span></ActionButton>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </>
            ) : <EmptyState icon={ImageOff} title={t("product.noImages")} />}
            {write && <><UploadForm action={addProductImage.bind(null, p.id)} label={t("product.addImage")} /><p className="text-xs text-ink-soft">{t("common.imageHint")}</p></>}
          </CardBody>
        </Card>
        <Card>
          <CardBody className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Pill tone={statusTone[p.status]}>{t(`productStatus.${p.status}`)}</Pill>
              <Pill tone={p.is_public ? "success" : "neutral"}>{p.is_public ? t("product.published") : t("product.private")}</Pill>
            </div>
            {p.short_description && <p className="text-ink-soft">{p.short_description}</p>}
            <Details items={[
              [t("product.wholesale_price"), `${formatMoney(p.wholesale_price, p.currency, locale)} / ${unit}`],
              [t("product.moq"), `${formatNumber(p.moq, locale)} ${unit}`],
              [t("product.lead_time_days"), t("product.days", { count: p.lead_time_days })],
              [t("product.stock"), <span key="s" className="flex items-center gap-2">{formatNumber(stock?.quantity ?? 0, locale)} {unit}{stock?.is_low && p.low_stock_threshold > 0 && <Pill tone="warning">{t("inventory.low")}</Pill>}</span>],
              [t("product.category_id"), p.categories?.name ?? t("product.noCategory")],
              [t("product.origin"), p.origin],
              ...((p.specifications as unknown as Spec[]) ?? []).map((s) => [s.label, s.value] as [string, string]),
            ]} />
            {p.description && <p className="whitespace-pre-line border-t border-line pt-4">{p.description}</p>}
          </CardBody>
        </Card>
      </div>
      <CostCard productId={p.id} price={p.wholesale_price} currency={p.currency} />
    </>
  );
}
