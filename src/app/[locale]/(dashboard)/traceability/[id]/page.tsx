import { notFound } from "next/navigation";
import { Download, Eye, EyeOff, FileText, MessageCircle, Printer, RefreshCw, Trash2, Truck } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { formatDate, formatNumber } from "@/lib/formatters";
import { Link } from "@/lib/i18n/routing";
import { bestBeforeState, todayIn } from "@/lib/utils/best-before";
import { whatsappLink } from "@/lib/utils/whatsapp";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, LinkButton } from "@/components/shared/blocks";
import { ActionButton } from "@/components/shared/action-button";
import { UploadForm } from "@/components/shared/upload-form";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { buttonStyles } from "@/components/ui/button";
import { Pill, statusTone } from "@/components/ui/status";
import { requireOrg } from "@/lib/auth/context";
import { uuid } from "@/lib/validations/common";
import { addDocument, removeDocument, rotateToken, setDocumentPublic } from "@/features/traceability/actions";
import { BestBeforeForm, PublicationForm } from "@/features/traceability/forms";
import { traceQr, traceUrl } from "@/features/traceability/qr";

export default async function BatchTracePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  const { supabase, org, can } = await requireOrg();
  const t = await getTranslations();
  const { data: b } = await supabase.from("production_batches").select("id, number, unit, status, best_before, completed_quantity, product_id, products(name)").eq("id", id).eq("organization_id", org.id).maybeSingle();
  if (!b) notFound();
  const locale = await getLocale();
  const [publication, documents, links] = await Promise.all([
    supabase.from("batch_publications").select("*").eq("batch_id", b.id).maybeSingle(),
    supabase.from("batch_documents").select("*").eq("batch_id", b.id).order("created_at"),
    supabase.from("order_batch_links").select("order_id, orders(number, status, buyers(company_name, contact_name, phone, email, country), order_items(product_id, quantity))").eq("batch_id", b.id),
  ]);
  if (links.error) throw links.error;
  const unit = t.has(`units.${b.unit}`) ? t(`units.${b.unit}`) : b.unit;
  const expiry = b.best_before ? bestBeforeState(b.best_before, todayIn(org.timezone)) : null;
  const p = publication.data;
  const write = can("traceability.write");
  const qr = p?.is_enabled ? await traceQr(p.token) : null;

  return (
    <>
      <PageHeader title={`${b.number} · ${b.products?.name}`} breadcrumbs={[{ label: t("traceability.title"), href: "/traceability" }, { label: b.number }]}
        actions={<LinkButton href={`/production/${b.id}`} variant="outline">{t("batch.details")}</LinkButton>} />
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          <Card><CardHeader title={t("traceability.bestBefore")} action={expiry && <Pill tone={statusTone[expiry.state]}>{t(`expiry.${expiry.state}`)}</Pill>} /><CardBody>
            {can("production.write") && b.status !== "cancelled" ? <BestBeforeForm key={b.best_before ?? ""} batchId={b.id} value={b.best_before ?? ""} />
              : <p>{formatDate(b.best_before, locale, "long")}</p>}
          </CardBody></Card>
          <Card><CardHeader title={t("traceability.whereTitle")} description={t("traceability.whereHint")} /><CardBody className="space-y-3">
            {links.data.length ? (
              <ul className="divide-y divide-line">{links.data.map((l) => {
                const order = l.orders!;
                const buyer = order.buyers!;
                const quantity = order.order_items.filter((i) => i.product_id === b.product_id).reduce((a, i) => a + Math.round(i.quantity * 1000), 0) / 1000;
                const message = t("traceability.contactMessage", { batch: b.number, product: b.products?.name ?? "", order: order.number, organization: org.name });
                return (
                  <li key={l.order_id} className="flex flex-wrap items-center gap-3 py-2">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{buyer.company_name}</p>
                      <p className="text-[13px] text-ink-soft"><Link href={`/orders/${l.order_id}`} className="font-mono text-primary" dir="ltr">{order.number}</Link> · {t(`orderStatus.${order.status}`)}{quantity > 0 ? ` · ${formatNumber(quantity, locale)} ${unit}` : ""}</p>
                      <p className="text-[13px] text-ink-soft" dir="ltr">{[buyer.phone, buyer.email].filter(Boolean).join(" · ")}</p>
                    </div>
                    <a href={whatsappLink(message, buyer.phone, buyer.country)} target="_blank" rel="noreferrer" className={buttonStyles({ variant: "outline", size: "sm" })}><MessageCircle className="size-4" />WhatsApp</a>
                  </li>
                );
              })}</ul>
            ) : <EmptyState icon={Truck} title={t("traceability.whereEmpty")} description={t("traceability.whereEmptyBody")} />}
          </CardBody></Card>
          <Card><CardHeader title={t("traceability.publicPage")} /><CardBody>
            {write ? <PublicationForm batchId={b.id} defaults={{ is_enabled: p?.is_enabled ?? false, show_dates: p?.show_dates ?? true, show_stages: p?.show_stages ?? true, show_origin: p?.show_origin ?? true, story: p?.story ?? "" }} />
              : <p className="text-ink-soft">{t("errors.forbidden")}</p>}
          </CardBody></Card>
          <Card><CardHeader title={t("traceability.documents")} description={t("traceability.documentsHint")} /><CardBody className="space-y-3">
            {documents.data?.length ? (
              <ul className="divide-y divide-line">{documents.data.map((d) => (
                <li key={d.id} className="flex items-center gap-3 py-2">
                  <FileText className="size-4 text-ink-soft" />
                  <span className="flex-1 font-medium">{d.title}</span>
                  <Pill tone={d.is_public ? "success" : "neutral"}>{d.is_public ? t("product.published") : t("product.private")}</Pill>
                  {write && (
                    <>
                      <ActionButton size="icon" variant="ghost" action={setDocumentPublic.bind(null, d.id, !d.is_public)}>{d.is_public ? <EyeOff className="size-4" /> : <Eye className="size-4" />}<span className="sr-only">{d.is_public ? t("traceability.hide") : t("traceability.publish")}</span></ActionButton>
                      <ActionButton size="icon" variant="ghost" confirm={{ title: t("traceability.removeDocument") }} action={removeDocument.bind(null, d.id)}><Trash2 className="size-4" /><span className="sr-only">{t("common.delete")}</span></ActionButton>
                    </>
                  )}
                </li>
              ))}</ul>
            ) : <EmptyState icon={FileText} title={t("traceability.noDocuments")} />}
            {write && <UploadForm title action={addDocument.bind(null, b.id)} label={t("traceability.addDocument")} accept="application/pdf,image/jpeg,image/png" maxMb={10} />}
          </CardBody></Card>
        </div>
        <Card><CardHeader title={t("traceability.qr")} /><CardBody className="flex flex-col items-center gap-4 text-center">
          {qr && p ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qr} alt={t("traceability.qrAlt", { number: b.number })} width={220} height={220} className="rounded-lg border border-line" />
              <a href={traceUrl(p.token)} target="_blank" rel="noreferrer" className="break-all text-[13px] text-primary" dir="ltr">{traceUrl(p.token)}</a>
              <div className="flex flex-wrap justify-center gap-2">
                <a href={qr} download={`${b.number}-qr.svg`} className={buttonStyles({ variant: "outline" })}><Download className="size-4" />SVG</a>
                <LinkButton href={`/traceability/${b.id}/label`} variant="outline"><Printer className="size-4" />{t("traceability.labels")}</LinkButton>
                {write && <ActionButton variant="danger" confirm={{ title: t("traceability.rotate"), description: t("traceability.rotateBody") }} action={rotateToken.bind(null, b.id)}><RefreshCw className="size-4" />{t("traceability.rotate")}</ActionButton>}
              </div>
            </>
          ) : <EmptyState title={t("traceability.disabledTitle")} description={t("traceability.disabledBody")} />}
        </CardBody></Card>
      </div>
    </>
  );
}
