import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { getLocale } from "next-intl/server";
import { redirect } from "@/lib/i18n/routing";
import { createClient } from "@/lib/supabase/server";
import { isConfigured } from "@/lib/supabase/env";
import { can, type Permission, type Role } from "@/lib/permissions";

export const ORG_COOKIE = "cf_org";

export type Organization = {
  id: string; name: string; slug: string; industry: string; country: string; city: string | null; address: string | null;
  currency: string; locale: string; timezone: string; date_format: "short" | "medium" | "long"; description: string | null;
  logo_path: string | null; banner_path: string | null; contact_email: string | null; contact_phone: string | null; website: string | null;
};

export const getUser = cache(async () => {
  if (!isConfigured) return null;
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser(); // verified with the auth server, unlike getSession()
  return data.user;
});

export const getMemberships = cache(async () => {
  const user = await getUser();
  if (!user) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.from("memberships").select("role, organizations(*)").eq("user_id", user.id).order("created_at");
  if (error) throw error;
  return data.map((row) => ({ role: row.role as Role, organization: row.organizations as unknown as Organization }));
});

export async function requireUser() {
  const user = await getUser();
  if (!user) redirect({ href: "/login", locale: await getLocale() });
  return user!;
}

/** The active workspace. The cookie is only a preference: it is matched against real memberships. */
export const requireOrg = cache(async () => {
  const user = await requireUser();
  const memberships = await getMemberships();
  if (!memberships.length) redirect({ href: "/onboarding", locale: await getLocale() });
  const preferred = (await cookies()).get(ORG_COOKIE)?.value;
  const current = memberships.find((m) => m.organization.id === preferred) ?? memberships[0];
  const supabase = await createClient();
  return {
    user, supabase, memberships, role: current.role, org: current.organization,
    can: (permission: Permission) => can(current.role, permission),
  };
});
