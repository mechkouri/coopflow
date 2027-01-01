"use server";
import { revalidatePath } from "next/cache";
import { requireOrg } from "@/lib/auth/context";
import { done, fail, failFrom, parse, type ActionResult } from "@/lib/utils/action";
import { permitSchema } from "./schemas";

export async function addPermit(input: unknown): Promise<ActionResult> {
  const { supabase, org, can } = await requireOrg();
  if (!can("permits.write")) return fail("forbidden");
  const { data, error } = parse(permitSchema, input);
  if (error) return error;
  const result = await supabase.from("permits").insert({ organization_id: org.id, title: data.title, issuer: data.issuer || null, reference: data.reference || null, expires_on: data.expires_on });
  if (result.error) return failFrom(result.error);
  revalidatePath("/", "layout");
  return done();
}

export async function deletePermit(id: string): Promise<ActionResult> {
  const { supabase, org, can } = await requireOrg();
  if (!can("permits.write")) return fail("forbidden");
  const result = await supabase.from("permits").delete().eq("id", id).eq("organization_id", org.id);
  if (result.error) return failFrom(result.error);
  revalidatePath("/", "layout");
  return done();
}
