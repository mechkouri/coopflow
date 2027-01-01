import { ShieldCheck, Trash2 } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/blocks";
import { ActionButton } from "@/components/shared/action-button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Pill } from "@/components/ui/status";
import { requireOrg } from "@/lib/auth/context";
import { formatDate } from "@/lib/formatters";
import { deletePermit } from "@/features/permits/actions";
import { PermitForm } from "@/features/permits/forms";

export default async function PermitsPage() {
  const { supabase, org, can } = await requireOrg();
  const t = await getTranslations("permits");
  const locale = await getLocale();
  const { data, error } = await supabase.from("permits").select("*").eq("organization_id", org.id).order("expires_on");
  if (error) throw error;
  const today = Date.parse(new Intl.DateTimeFormat("en-CA", { timeZone: org.timezone }).format(new Date()));
  const write = can("permits.write");
  return (
    <>
      <PageHeader title={t("title")} description={t("subtitle")} />
      <Card className="mb-6">
        {!data.length ? <EmptyState icon={ShieldCheck} title={t("empty")} description={t("emptyBody")} /> : (
          <ul className="divide-y divide-line px-5">
            {data.map((p) => {
              const days = Math.round((Date.parse(p.expires_on) - today) / 86_400_000);
              return (
                <li key={p.id} className="flex flex-wrap items-center gap-3 py-4">
                  <div className="min-w-48 flex-1"><div className="font-semibold"><bdi>{p.title}</bdi></div><div className="text-xs text-ink-soft"><bdi>{[p.issuer, p.reference].filter(Boolean).join(" · ")}</bdi></div></div>
                  <span className="text-[13px] text-ink-soft">{formatDate(p.expires_on, locale, org.date_format)}</span>
                  <Pill tone={days <= 60 ? "warning" : "success"}>{days < 0 ? t("expired") : t("daysLeft", { count: days })}</Pill>
                  {write && <ActionButton size="icon" variant="ghost" confirm={{ title: t("remove") }} action={deletePermit.bind(null, p.id)}><Trash2 className="size-4" /><span className="sr-only">{t("remove")}</span></ActionButton>}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      {write && <Card><CardHeader title={t("add")} /><CardBody><PermitForm /></CardBody></Card>}
    </>
  );
}
