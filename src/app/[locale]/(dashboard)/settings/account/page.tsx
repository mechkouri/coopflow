import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/shared/page-header";
import { LinkButton } from "@/components/shared/blocks";
import { Card, CardBody } from "@/components/ui/card";
import { requireOrg } from "@/lib/auth/context";
import { AccountForm } from "@/features/settings/forms";

export default async function AccountSettingsPage() {
  const { supabase, user } = await requireOrg();
  const t = await getTranslations();
  const { data } = await supabase.from("profiles").select("full_name, locale").eq("id", user.id).single();
  return (
    <>
      <PageHeader title={t("settings.account")} description={user.email} actions={<LinkButton href="/reset-password" variant="outline">{t("auth.updatePassword")}</LinkButton>} />
      <Card><CardBody><AccountForm defaults={{ full_name: data?.full_name ?? "", locale: data?.locale ?? "en" }} /></CardBody></Card>
    </>
  );
}
