import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/shared/page-header";
import { Card } from "@/components/ui/card";
import { requireOrg } from "@/lib/auth/context";
import { notificationTypes } from "@/lib/validations/options";
import { PreferenceToggle } from "@/features/settings/forms";

export default async function NotificationSettingsPage() {
  const { supabase, org, user } = await requireOrg();
  const t = await getTranslations();
  const { data } = await supabase.from("notification_preferences").select("type, in_app").eq("organization_id", org.id).eq("user_id", user.id);
  return (
    <>
      <PageHeader title={t("notifications.preferences")} description={t("notifications.emailNotYet")} />
      <Card><ul className="divide-y divide-line">
        {notificationTypes.map((type) => (
          <li key={type} className="flex items-center justify-between gap-3 p-4">
            <span className="font-medium">{t(`notificationType.${type}`)}</span>
            <PreferenceToggle type={type} enabled={data?.find((p) => p.type === type)?.in_app ?? true} />
          </li>
        ))}
      </ul></Card>
    </>
  );
}
