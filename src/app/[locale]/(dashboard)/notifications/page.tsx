import { Bell, CheckCheck, Settings2 } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, LinkButton } from "@/components/shared/blocks";
import { ActionButton } from "@/components/shared/action-button";
import { Card } from "@/components/ui/card";
import { requireOrg } from "@/lib/auth/context";
import { formatDateTime } from "@/lib/formatters";
import { Link } from "@/lib/i18n/routing";
import { markRead } from "@/features/notifications/actions";

export default async function NotificationsPage() {
  const { supabase, org, user } = await requireOrg();
  const t = await getTranslations();
  const locale = await getLocale();
  const { data, error } = await supabase.from("notifications").select("id, type, data, link, read_at, created_at").eq("organization_id", org.id).eq("user_id", user.id).order("created_at", { ascending: false }).limit(100);
  if (error) throw error;

  const message = (type: string, payload: Record<string, string>) => {
    const values = { number: "", status: "", product: "", quantity: "", unit: "", company: "", email: "", date: "", ...payload };
    if (values.status) values.status = t(`orderStatus.${values.status}`);
    if (values.unit && t.has(`units.${values.unit}`)) values.unit = t(`units.${values.unit}`);
    return t(`notificationMessage.${type}`, values);
  };

  return (
    <>
      <PageHeader title={t("nav.notifications")} actions={
        <>
          <LinkButton href="/settings/notifications" variant="outline"><Settings2 className="size-4" />{t("notifications.preferences")}</LinkButton>
          {data.some((n) => !n.read_at) && <ActionButton action={markRead.bind(null, null)}><CheckCheck className="size-4" />{t("notifications.markAll")}</ActionButton>}
        </>} />
      <Card>
        {data.length === 0 ? <EmptyState icon={Bell} title={t("notifications.emptyTitle")} description={t("notifications.emptyBody")} /> : (
          <ul className="divide-y divide-line">{data.map((n) => (
            <li key={n.id} className="flex items-center gap-3 p-4">
              <span className={`size-2 shrink-0 rounded-full ${n.read_at ? "bg-transparent" : "bg-terracotta"}`} />
              <div className="flex-1">
                {!n.read_at && <span className="sr-only">{t("notifications.unread")} </span>}
                {n.link ? <Link href={n.link} className={n.read_at ? "hover:text-primary" : "font-semibold hover:text-primary"}>{message(n.type, n.data as Record<string, string>)}</Link> : <span>{message(n.type, n.data as Record<string, string>)}</span>}
                <div className="text-xs text-ink-soft">{formatDateTime(n.created_at, locale, org.timezone)}</div>
              </div>
              {!n.read_at && <ActionButton size="sm" variant="ghost" action={markRead.bind(null, n.id)}>{t("notifications.markRead")}</ActionButton>}
            </li>
          ))}</ul>
        )}
      </Card>
    </>
  );
}
