"use server";
import { cookies } from "next/headers";
import { getLocale } from "next-intl/server";
import { redirect } from "@/lib/i18n/routing";
import { createClient } from "@/lib/supabase/server";
import { appUrl, isConfigured } from "@/lib/supabase/env";
import { done, fail, parse, type ActionResult } from "@/lib/utils/action";
import { ORG_COOKIE } from "@/lib/auth/context";
import { forgotSchema, loginSchema, registerSchema, resetSchema, safeNext } from "./schemas";

const authError = (error: { code?: string; status?: number }) =>
  fail(error.code === "invalid_credentials" ? "invalid_credentials"
    : error.code === "email_not_confirmed" ? "email_not_confirmed"
    : error.code === "user_already_exists" ? "signup_failed"
    : error.code === "email_address_not_authorized" || error.code === "email_address_invalid" ? "email_not_allowed"
    : error.code === "weak_password" ? "weak_password"
    : error.status === 429 ? "rate_limited" : "unexpected");

export async function signIn(next: string | null, input: unknown): Promise<ActionResult> {
  if (!isConfigured) return fail("not_configured");
  const { data, error } = parse(loginSchema, input);
  if (error) return error;
  const supabase = await createClient();
  const result = await supabase.auth.signInWithPassword(data);
  if (result.error) return authError(result.error);
  return done({ data: safeNext(next) });
}

export async function signUp(next: string | null, input: unknown): Promise<ActionResult> {
  if (!isConfigured) return fail("not_configured");
  const { data, error } = parse(registerSchema, input);
  if (error) return error;
  const supabase = await createClient();
  const target = safeNext(next, "/onboarding");
  const result = await supabase.auth.signUp({
    email: data.email, password: data.password,
    options: { data: { full_name: data.full_name, locale: await getLocale() }, emailRedirectTo: `${appUrl}/auth/confirm?next=${encodeURIComponent(target)}` },
  });
  if (result.error) return authError(result.error);
  // With email confirmation enabled there is no session yet.
  return done({ data: result.data.session ? target : "" });
}

export async function requestPasswordReset(input: unknown): Promise<ActionResult> {
  if (!isConfigured) return fail("not_configured");
  const { data, error } = parse(forgotSchema, input);
  if (error) return error;
  const supabase = await createClient();
  const result = await supabase.auth.resetPasswordForEmail(data.email, { redirectTo: `${appUrl}/auth/confirm?next=/reset-password` });
  // Same answer whether or not the address exists.
  return result.error?.status === 429 ? fail("rate_limited") : done();
}

export async function updatePassword(input: unknown): Promise<ActionResult> {
  const { data, error } = parse(resetSchema, input);
  if (error) return error;
  const supabase = await createClient();
  const result = await supabase.auth.updateUser({ password: data.password });
  return result.error ? fail(result.error.code === "same_password" ? "same_password" : "unexpected") : done();
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  (await cookies()).delete(ORG_COOKIE);
  redirect({ href: "/login", locale: await getLocale() });
}
