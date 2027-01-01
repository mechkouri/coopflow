import { Trash2, X } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/shared/page-header";
import { ActionButton } from "@/components/shared/action-button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Pill } from "@/components/ui/status";
import { requireOrg } from "@/lib/auth/context";
import { formatDate, formatDateTime } from "@/lib/formatters";
import { removeMember, revokeInvitation } from "@/features/organizations/actions";
import { InviteForm, RoleSelect } from "@/features/organizations/forms";
import { getMembers } from "@/features/orders/queries";

export default async function TeamPage() {
  const { supabase, org, role, user, can } = await requireOrg();
  const t = await getTranslations();
  const locale = await getLocale();
  const manage = can("team.manage");
  const members = await getMembers();
  const [invites, audit] = manage ? await Promise.all([
    supabase.from("invitations").select("id, email, role, expires_at").eq("organization_id", org.id).is("accepted_at", null).is("revoked_at", null).order("created_at", { ascending: false }),
    supabase.from("audit_logs").select("id, action, created_at, profiles(full_name)").eq("organization_id", org.id).order("created_at", { ascending: false }).limit(20),
  ]) : [null, null];
  const now = new Date().toISOString();

  return (
    <>
      <PageHeader title={t("settings.team")} description={t("team.subtitle")} />
      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <div className="space-y-6">
          <Card><CardHeader title={t("team.members")} /><CardBody>
            <ul className="divide-y divide-line">{members.map((m) => {
              const locked = !manage || (m.role === "owner" && role !== "owner");
              return (
                <li key={m.id} className="flex flex-wrap items-center gap-3 py-3">
                  <div className="min-w-0 flex-1"><p className="font-semibold">{m.name}</p><p className="truncate text-[13px] text-ink-soft">{m.email}</p></div>
                  <Pill tone="success">{t("team.active")}</Pill>
                  <RoleSelect userId={m.id} role={m.role} canSetOwner={role === "owner"} disabled={locked} />
                  {!locked && m.id !== user.id && <ActionButton size="icon" variant="ghost" confirm={{ title: t("team.remove"), description: t("team.removeBody", { name: m.name }) }} action={removeMember.bind(null, m.id)}><Trash2 className="size-4" /><span className="sr-only">{t("team.remove")}</span></ActionButton>}
                </li>
              );
            })}</ul>
          </CardBody></Card>
          {manage && (
            <Card><CardHeader title={t("team.pending")} /><CardBody>
              {invites?.data?.length ? <ul className="divide-y divide-line">{invites.data.map((i) => (
                <li key={i.id} className="flex flex-wrap items-center gap-3 py-2.5">
                  <span className="flex-1 font-medium">{i.email}</span>
                  <span className="text-[13px] text-ink-soft">{t(`roles.${i.role}`)}</span>
                  <Pill tone={i.expires_at < now ? "danger" : "warning"}>{i.expires_at < now ? t("team.expired") : t("team.expires", { date: formatDate(i.expires_at, locale) })}</Pill>
                  <ActionButton size="icon" variant="ghost" action={revokeInvitation.bind(null, i.id)}><X className="size-4" /><span className="sr-only">{t("team.revoke")}</span></ActionButton>
                </li>
              ))}</ul> : <p className="text-ink-soft">{t("team.noPending")}</p>}
            </CardBody></Card>
          )}
        </div>
        {manage && (
          <div className="space-y-6">
            <Card><CardHeader title={t("team.invite")} /><CardBody><InviteForm canInviteOwner={role === "owner"} /></CardBody></Card>
            <Card><CardHeader title={t("team.audit")} /><CardBody>
              <ul className="space-y-2">{audit?.data?.map((a) => (
                <li key={a.id} className="text-[13px]">
                  <span className="font-medium">{t(`auditAction.${a.action.replace(".", "_")}`)}</span>
                  <div className="text-xs text-ink-soft">{a.profiles?.full_name} · {formatDateTime(a.created_at, locale, org.timezone)}</div>
                </li>
              ))}</ul>
            </CardBody></Card>
          </div>
        )}
      </div>
    </>
  );
}
