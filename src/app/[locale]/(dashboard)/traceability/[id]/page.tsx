import { notFound } from "next/navigation";
import { Download, Eye, EyeOff, FileText, Printer, RefreshCw, Trash2 } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, LinkButton } from "@/components/shared/blocks";
import { ActionButton } from "@/components/shared/action-button";
import { UploadForm } from "@/components/shared/upload-form";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { buttonStyles } from "@/components/ui/button";
import { Pill } from "@/components/ui/status";
import { requireOrg } from "@/lib/auth/context";
import { uuid } from "@/lib/validations/common";
import { addDocument, removeDocument, rotateToken, setDocumentPublic } from "@/features/traceability/actions";
import { PublicationForm } from "@/features/traceability/forms";
import { traceQr, traceUrl } from "@/features/traceability/qr";

export default async function BatchTracePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  const { supabase, org, can } = await requireOrg();
  const t = await getTranslations();
  const { data: b } = await supabase.from("production_batches").select("id, number, products(name)").eq("id", id).eq("organization_id", org.id).maybeSingle();
  if (!b) notFound();
  const [publication, documents] = await Promise.all([
    supabase.from("batch_publications").select("*").eq("batch_id", b.id).maybeSingle(),
    supabase.from("batch_documents").select("*").eq("batch_id", b.id).order("created_at"),
  ]);
  const p = publication.data;
  const write = can("traceability.write");
  const qr = p?.is_enabled ? await traceQr(p.token) : null;

  return (
    <>
      <PageHeader title={`${b.number} · ${b.products?.name}`} breadcrumbs={[{ label: t("traceability.title"), href: "/traceability" }, { label: b.number }]}
        actions={<LinkButton href={`/production/${b.id}`} variant="outline">{t("batch.details")}</LinkButton>} />
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-6">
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
