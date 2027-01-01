import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Check, FileText, Share2 } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Details, LinkButton } from "@/components/shared/blocks";
import { buttonStyles } from "@/components/ui/button";
import { Pill, statusTone } from "@/components/ui/status";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { countryName, formatDate } from "@/lib/formatters";
import { createPublicClient } from "@/lib/supabase/server";
import { isConfigured } from "@/lib/supabase/env";
import { traceUrl } from "@/features/traceability/qr";
import { whatsappLink } from "@/lib/utils/whatsapp";
import { mediaUrl } from "@/lib/utils/storage";

export const dynamic = "force-dynamic"; // revocation must take effect immediately
export const metadata: Metadata = { robots: { index: false, follow: false }, referrer: "no-referrer" };

type Trace = {
  organization: { name: string; logo_path: string | null; city: string | null; country: string; slug: string | null };
  batch_number: string; best_before: string | null; status: string; story: string | null; start_date: string | null; completed_date: string | null;
  product: { name: string; description: string | null; origin: string | null; image: string | null };
  stages: { status: string; date: string | null }[] | null;
  documents: { title: string; path: string }[];
};

export default async function TracePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!isConfigured || !/^[0-9a-f]{32}$/.test(token)) notFound();
  const client = createPublicClient();
  const { data, error } = await client.rpc("get_public_trace", { p_token: token });
  if (error) throw error;
  const trace = data as unknown as Trace | null;
  if (!trace) notFound();
  const t = await getTranslations();
  const locale = await getLocale();
  const documents = await Promise.all(trace.documents.map(async (d) => ({ title: d.title, url: (await client.storage.from("documents").createSignedUrl(d.path, 600)).data?.signedUrl })));
  const { organization: org, product } = trace;

  return (
    <main className="mx-auto max-w-2xl space-y-5 px-4 py-6">
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {org.logo_path && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={mediaUrl(org.logo_path)!} alt="" className="size-11 rounded-full object-cover" />
          )}
          <div><p className="font-semibold">{org.name}</p><p className="text-xs text-ink-soft">{[org.city, countryName(org.country, locale)].filter(Boolean).join(", ")}</p></div>
        </div>
        <LanguageSwitcher />
      </header>
      <Card className="overflow-hidden">
        {product.image && <div className="relative aspect-[4/3]"><Image src={mediaUrl(product.image)!} alt={product.name} fill priority sizes="672px" className="object-cover" /></div>}
        <CardBody className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2"><h1 className="text-2xl font-semibold">{product.name}</h1><Pill tone={statusTone[trace.status]}>{t(`batchStatus.${trace.status}`)}</Pill></div>
          {product.description && <p className="text-ink-soft"><bdi>{product.description}</bdi></p>}
          <Details items={[
            [t("batch.number"), <span key="n" className="font-mono" dir="ltr">{trace.batch_number}</span>],
            ...(product.origin ? [[t("product.origin"), product.origin] as [string, string]] : []),
            ...(trace.start_date ? [[t("trace.productionDate"), formatDate(trace.start_date, locale, "long")] as [string, string]] : []),
            ...(trace.completed_date ? [[t("batch.completedAt"), formatDate(trace.completed_date, locale, "long")] as [string, string]] : []),
            ...(trace.best_before ? [[t("traceability.bestBefore"), formatDate(trace.best_before, locale, "long")] as [string, string]] : []),
          ]} />
        </CardBody>
      </Card>
      {trace.story && <Card><CardHeader title={t("trace.story")} /><CardBody><p className="whitespace-pre-line"><bdi>{trace.story}</bdi></p></CardBody></Card>}
      {trace.stages && trace.stages.length > 0 && (
        <Card><CardHeader title={t("trace.stages")} /><CardBody>
          <ol>{trace.stages.map((s, i) => (
            <li key={i} className="relative flex gap-3 pb-5 last:pb-0">
              {i < trace.stages!.length - 1 && <span aria-hidden className="absolute start-3 top-6 bottom-0 w-px bg-primary/30" />}
              <span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-full bg-primary text-white"><Check className="size-3.5" /></span>
              <div><p className="font-semibold">{t(`batchStatus.${s.status}`)}</p>{s.date && <p className="text-xs text-ink-soft">{formatDate(s.date, locale)}</p>}</div>
            </li>
          ))}</ol>
        </CardBody></Card>
      )}
      {documents.length > 0 && (
        <Card><CardHeader title={t("traceability.documents")} /><CardBody>
          <ul className="space-y-2">{documents.map((d) => d.url && <li key={d.title}><a href={d.url} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-primary"><FileText className="size-4" />{d.title}</a></li>)}</ul>
          <p className="mt-3 text-xs text-ink-soft">{t("trace.unverified")}</p>
        </CardBody></Card>
      )}
      <div className="flex flex-wrap justify-center gap-2">
        <a href={whatsappLink(`${product.name} · ${org.name}\n${traceUrl(token)}`)} target="_blank" rel="noreferrer" className={buttonStyles({ variant: "outline" })}><Share2 className="size-4" />{t("trace.share")}</a>
        {org.slug && <LinkButton href={`/c/${org.slug}`} variant="outline">{t("nav.viewCatalogue")}</LinkButton>}
      </div>
    </main>
  );
}
