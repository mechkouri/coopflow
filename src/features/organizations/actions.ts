"use server";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { getLocale } from "next-intl/server";
import { getMemberships, ORG_COOKIE, requireOrg, requireUser } from "@/lib/auth/context";
import { createClient } from "@/lib/supabase/server";
import { appUrl } from "@/lib/supabase/env";
import { done, fail, failFrom, parse, type ActionResult } from "@/lib/utils/action";
import { uploadFile } from "@/lib/utils/upload";
import { nullify, uuid } from "@/lib/validations/common";
import { createOrgSchema, inviteSchema, organizationSchema } from "./schemas";
import { roles, type Role } from "@/lib/permissions";

async function remember(orgId: string) {
  (await cookies()).set(ORG_COOKIE, orgId, { httpOnly: true, sameSite: "lax", secure: appUrl.startsWith("https"), path: "/", maxAge: 60 * 60 * 24 * 365 });
}

export async function createOrganization(form: FormData): Promise<ActionResult> {
  await requireUser();
  const { data, error } = parse(createOrgSchema, Object.fromEntries(form));
  if (error) return error;
  const supabase = await createClient();
  const result = await supabase.rpc("create_organization", { p: data });
  if (result.error) return failFrom(result.error);
  await remember(result.data);
  const logo = form.get("logo");
  if (logo instanceof File && logo.size) {
    const upload = await uploadFile(supabase, result.data, logo, "image");
    // The workspace exists either way; a rejected logo can be added again in settings.
    if (upload.path) await supabase.from("organizations").update({ logo_path: upload.path }).eq("id", result.data);
  }
  revalidatePath("/", "layout");
  return done({ id: result.data });
}

export async function switchOrganization(id: string): Promise<ActionResult> {
  const memberships = await getMemberships();
  if (!memberships.some((m) => m.organization.id === id)) return fail("forbidden");
  await remember(id);
  revalidatePath("/", "layout");
  return done();
}

export async function updateOrganization(input: unknown): Promise<ActionResult> {
  const { supabase, org, can } = await requireOrg();
  if (!can("organization.write")) return fail("forbidden");
  const { data, error } = parse(organizationSchema, input);
  if (error) return error;
  const result = await supabase.from("organizations").update({ ...nullify(data), name: data.name, industry: data.industry, country: data.country, currency: data.currency, locale: data.locale, timezone: data.timezone, date_format: data.date_format }).eq("id", org.id);
  if (result.error) return failFrom(result.error);
  revalidatePath("/", "layout");
  return done();
}

export async function uploadOrganizationImage(field: "logo_path" | "banner_path", form: FormData): Promise<ActionResult> {
  const { supabase, org, can } = await requireOrg();
  if (!can("organization.write") || (field !== "logo_path" && field !== "banner_path")) return fail("forbidden");
  const upload = await uploadFile(supabase, org.id, form.get("file"), "image");
  if (upload.error !== undefined) return fail(upload.error);
  const result = await supabase.from("organizations").update(field === "logo_path" ? { logo_path: upload.path } : { banner_path: upload.path }).eq("id", org.id);
  if (result.error) return failFrom(result.error);
  const previous = org[field];
  if (previous && !previous.startsWith("/")) await supabase.storage.from("media").remove([previous]);
  revalidatePath("/", "layout");
  return done();
}

/** There is no email provider yet: the link is returned once so the inviter can share it. */
export async function inviteMember(input: unknown): Promise<ActionResult> {
  const { supabase, org, can } = await requireOrg();
  if (!can("team.manage")) return fail("forbidden");
  const { data, error } = parse(inviteSchema, input);
  if (error) return error;
  const result = await supabase.rpc("create_invitation", { p_org: org.id, p_email: data.email, p_role: data.role });
  if (result.error) return failFrom(result.error);
  revalidatePath("/", "layout");
  const locale = await getLocale();
  return done({ data: `${appUrl}${locale === "en" ? "" : `/${locale}`}/invite/${result.data}` });
}

export async function revokeInvitation(id: string): Promise<ActionResult> {
  const { supabase } = await requireOrg();
  const result = await supabase.rpc("revoke_invitation", { p_id: id });
  if (result.error) return failFrom(result.error);
  revalidatePath("/", "layout");
  return done();
}

export async function changeRole(userId: string, role: Role): Promise<ActionResult> {
  const { supabase, org } = await requireOrg();
  if (!roles.includes(role) || !uuid.safeParse(userId).success) return fail("invalid_input");
  const result = await supabase.rpc("update_member_role", { p_org: org.id, p_user: userId, p_role: role });
  if (result.error) return failFrom(result.error);
  revalidatePath("/", "layout");
  return done();
}

export async function removeMember(userId: string): Promise<ActionResult> {
  const { supabase, org } = await requireOrg();
  const result = await supabase.rpc("remove_member", { p_org: org.id, p_user: userId });
  if (result.error) return failFrom(result.error);
  revalidatePath("/", "layout");
  return done();
}

export async function acceptInvitation(token: string): Promise<ActionResult> {
  await requireUser();
  const supabase = await createClient();
  const result = await supabase.rpc("accept_invitation", { p_token: token });
  if (result.error) return failFrom(result.error);
  await remember(result.data);
  revalidatePath("/", "layout");
  return done();
}
