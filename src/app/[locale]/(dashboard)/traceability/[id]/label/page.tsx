import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { formatDate } from "@/lib/formatters";
import { PageHeader } from "@/components/shared/page-header";
import { PrintButton } from "@/components/shared/print-button";
import { requireOrg } from "@/lib/auth/context";
import { uuid } from "@/lib/validations/common";
import { traceQr } from "@/features/traceability/qr";

export default async function LabelPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  const { supabase, org } = await requireOrg();
  const t = await getTranslations("traceability");
  const locale = await getLocale();
  const { data: b } = await supabase.from("production_batches").select("id, number, best_before, products(name), batch_publications(token, is_enabled)").eq("id", id).eq("organization_id", org.id).maybeSingle();
  const publication = b && [b.batch_publications].flat()[0];
  if (!b || !publication?.is_enabled) notFound();
  const qr = await traceQr(publication.token);
  return (
    <>
      <PageHeader title={t("labels")} description={t("labelsHint")} actions={<PrintButton />} />
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 print:grid-cols-3">
        {Array.from({ length: 12 }, (_, i) => (
          <li key={i} className="flex break-inside-avoid items-center gap-3 rounded-md border border-line bg-surface p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qr} alt="" width={84} height={84} />
            <div className="min-w-0 text-xs">
              <p className="truncate font-semibold">{org.name}</p>
              <p className="line-clamp-2">{b.products?.name}</p>
              <p className="font-mono" dir="ltr">{b.number}</p>
              {b.best_before && <p>{t("bestBefore")}: <bdi>{formatDate(b.best_before, locale)}</bdi></p>}
              <p className="text-ink-soft">{t("scan")}</p>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
