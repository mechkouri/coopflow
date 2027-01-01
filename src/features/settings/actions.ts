"use server";
import { revalidatePath } from "next/cache";
import { requireOrg } from "@/lib/auth/context";
import { done, fail, failFrom, parse, type ActionResult } from "@/lib/utils/action";
import { accountSchema, catalogSchema } from "./schemas";

export async function saveAccount(input: unknown): Promise<ActionResult> {
  const { supabase, user } = await requireOrg();
  const { data, error } = parse(accountSchema, input);
  if (error) return error;
  const result = await supabase.from("profiles").update(data).eq("id", user.id);
  if (result.error) return failFrom(result.error);
  revalidatePath("/", "layout");
  return done();
}

export async function saveCatalog(input: unknown): Promise<ActionResult> {
  const { supabase, org, can } = await requireOrg();
  if (!can("catalog.write")) return fail("forbidden");
  const { data, error } = parse(catalogSchema, input);
  if (error) return error;
  const result = await supabase.from("catalog_settings").update({ ...data, headline: data.headline || null, intro: data.intro || null }).eq("organization_id", org.id);
  if (result.error) return failFrom(result.error);
  revalidatePath("/", "layout");
  return done();
}
