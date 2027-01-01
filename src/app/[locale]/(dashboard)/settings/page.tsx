import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/shared/page-header";
import { UploadForm } from "@/components/shared/upload-form";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { requireOrg } from "@/lib/auth/context";
import { mediaUrl } from "@/lib/utils/storage";
import { uploadOrganizationImage } from "@/features/organizations/actions";
import { OrganizationForm } from "@/features/organizations/forms";

export default async function OrganizationSettingsPage() {
  const { org, can } = await requireOrg();
  const t = await getTranslations();
  const write = can("organization.write");
  const keys = ["name", "industry", "city", "country", "address", "currency", "locale", "timezone", "date_format", "contact_email", "contact_phone", "website", "description"] as const;
  const image = (field: "logo_path" | "banner_path", label: string, cls: string) => (
    <div className="space-y-2">
      <p className="font-medium">{label}</p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {org[field] ? <img src={mediaUrl(org[field])!} alt={label} className={`rounded-lg border border-line object-cover ${cls}`} /> : <div className={`rounded-lg bg-muted ${cls}`} />}
      {write && <UploadForm action={uploadOrganizationImage.bind(null, field)} label={t("common.upload")} />}
    </div>
  );
  return (
    <>
      <PageHeader title={t("settings.organization")} description={write ? undefined : t("settings.readOnly")} />
      <div className="space-y-6">
        <Card><CardBody><OrganizationForm disabled={!write} defaults={Object.fromEntries(keys.map((k) => [k, org[k] ?? ""]))} /></CardBody></Card>
        <Card><CardHeader title={t("settings.images")} description={t("common.imageHint")} /><CardBody className="grid gap-6 md:grid-cols-2">
          {image("logo_path", t("organization.logo"), "size-28")}
          {image("banner_path", t("organization.banner"), "aspect-[3/1] w-full")}
        </CardBody></Card>
      </div>
    </>
  );
}
