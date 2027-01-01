import { getTranslations } from "next-intl/server";
import { ActionButton } from "@/components/shared/action-button";
import { LinkButton } from "@/components/shared/blocks";
import { acceptInvitation } from "@/features/organizations/actions";
import { signOut } from "@/features/auth/actions";
import { Button } from "@/components/ui/button";
import { getUser } from "@/lib/auth/context";
import { createClient } from "@/lib/supabase/server";

export const metadata = { robots: { index: false }, referrer: "no-referrer" as const };

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const t = await getTranslations();
  const supabase = await createClient();
  const { data } = await supabase.rpc("get_invitation", { p_token: token });
  const invite = data as { organization_name: string; email: string; role: string; status: string } | null;
  const user = await getUser();
  if (!invite || invite.status !== "pending") {
    return <><h1 className="text-2xl font-semibold">{t("invite.invalidTitle")}</h1><p className="mt-2 text-ink-soft">{t("invite.invalid")}</p></>;
  }
  const next = encodeURIComponent(`/invite/${token}`);
  const matches = user?.email?.toLowerCase() === invite.email;
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">{t("invite.title", { organization: invite.organization_name })}</h1>
      <p className="text-ink-soft">{t("invite.body", { role: t(`roles.${invite.role}`), email: invite.email })}</p>
      {!user ? (
        <div className="flex gap-2">
          <LinkButton href={`/register?next=${next}`}>{t("auth.createAccount")}</LinkButton>
          <LinkButton href={`/login?next=${next}`} variant="outline">{t("auth.signIn")}</LinkButton>
        </div>
      ) : matches ? (
        <ActionButton action={acceptInvitation.bind(null, token)} redirectTo="/dashboard">{t("invite.accept")}</ActionButton>
      ) : (
        <form action={signOut} className="space-y-3">
          <p role="alert" className="rounded-md bg-warning-soft p-3 text-sm">{t("invite.wrongAccount", { email: user.email ?? "" })}</p>
          <Button type="submit" variant="outline">{t("nav.signOut")}</Button>
        </form>
      )}
    </div>
  );
}
