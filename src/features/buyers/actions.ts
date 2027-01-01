"use server";
import { revalidatePath } from "next/cache";
import { requireOrg } from "@/lib/auth/context";
import { done, fail, failFrom, parse, type ActionResult } from "@/lib/utils/action";
import { nullify } from "@/lib/validations/common";
import { buyerSchema, noteSchema, parseTags } from "./schemas";

const refresh = () => revalidatePath("/", "layout");

export async function saveBuyer(id: string | null, input: unknown): Promise<ActionResult> {
  const { supabase, org, can } = await requireOrg();
  if (!can("buyers.write")) return fail("forbidden");
  const { data, error } = parse(buyerSchema, input);
  if (error) return error;
  const row = { ...nullify(data), company_name: data.company_name, buyer_type: data.buyer_type, tags: parseTags(data.tags), payment_terms_days: Number(data.payment_terms_days) };
  const result = id
    ? await supabase.from("buyers").update(row).eq("id", id).eq("organization_id", org.id).select("id").single()
    : await supabase.from("buyers").insert({ ...row, organization_id: org.id }).select("id").single();
  if (result.error) return failFrom(result.error);
  refresh();
  return done({ id: result.data.id });
}

export async function setBuyerArchived(id: string, archived: boolean): Promise<ActionResult> {
  const { supabase, org, can } = await requireOrg();
  if (!can("buyers.write")) return fail("forbidden");
  const result = await supabase.from("buyers").update({ archived_at: archived ? new Date().toISOString() : null }).eq("id", id).eq("organization_id", org.id);
  if (result.error) return failFrom(result.error);
  refresh();
  return done();
}

export async function addNote(buyerId: string, input: unknown): Promise<ActionResult> {
  const { supabase, org, can } = await requireOrg();
  if (!can("buyers.write")) return fail("forbidden");
  const { data, error } = parse(noteSchema, input);
  if (error) return error;
  const result = await supabase.from("buyer_notes").insert({ organization_id: org.id, buyer_id: buyerId, body: data.body });
  if (result.error) return failFrom(result.error);
  refresh();
  return done();
}
