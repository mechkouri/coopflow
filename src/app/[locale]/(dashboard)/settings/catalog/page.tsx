import { ExternalLink } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/shared/page-header";
import { LinkButton } from "@/components/shared/blocks";
import { Card, CardBody } from "@/components/ui/card";
import { requireOrg } from "@/lib/auth/context";
import { appUrl } from "@/lib/supabase/env";
import { CatalogForm } from "@/features/settings/forms";
import { ShareButtons } from "@/components/shared/share-buttons";
import { whatsappLink } from "@/lib/utils/whatsapp";

export default async function CatalogSettingsPage() {
  const { supabase, org, can } = await requireOrg();
  const t = await getTranslations("catalogSettings");
  const [settings, published] = await Promise.all([
    supabase.from("catalog_settings").select("*").eq("organization_id", org.id).single(),
    supabase.from("products").select("id", { count: "exact", head: true }).eq("organization_id", org.id).eq("is_public", true).eq("status", "active"),
  ]);
  const s = settings.data;
  const url = `${appUrl}/c/${org.slug}`;
  const share = await getTranslations("share");
  return (
    <>
      <PageHeader title={t("title")} description={t("visibleProducts", { count: published.count ?? 0 })}
        actions={s?.is_published && <><ShareButtons url={url} message={whatsappLink(share("catalogueText", { url }))} /><LinkButton href={`/c/${org.slug}`} variant="outline"><ExternalLink className="size-4" />{t("open")}</LinkButton></>} />
      <p className="mb-4 text-[13px] text-ink-soft">{t("address")} <span className="font-mono" dir="ltr">{appUrl}/c/{org.slug}</span></p>
      <Card><CardBody>
        <CatalogForm disabled={!can("catalog.write")} defaults={{
          is_published: s?.is_published ?? false, headline: s?.headline ?? "", intro: s?.intro ?? "", show_prices: s?.show_prices ?? false,
          show_contact: s?.show_contact ?? true, inquiries_enabled: s?.inquiries_enabled ?? true,
        }} />
      </CardBody></Card>
    </>
  );
}
