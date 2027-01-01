"use server";
import { revalidatePath } from "next/cache";
import { requireOrg } from "@/lib/auth/context";
import { done, fail, failFrom, parse, type ActionResult } from "@/lib/utils/action";
import { nullify, uuid } from "@/lib/validations/common";
import { deliverySchema, memberPaymentSchema, memberSchema } from "./schemas";

const refresh = () => revalidatePath("/", "layout");

export async function saveMember(id: string | null, input: unknown): Promise<ActionResult> {
  const { supabase, org, can } = await requireOrg();
  if (!can("members.write")) return fail("forbidden");
  const { data, error } = parse(memberSchema, input);
  if (error) return error;
  const row = { ...nullify(data), full_name: data.full_name };
  const result = id
    ? await supabase.from("members").update(row).eq("id", id).eq("organization_id", org.id).select("id").single()
    : await supabase.from("members").insert({ ...row, organization_id: org.id }).select("id").single();
  if (result.error) return failFrom(result.error);
  refresh();
  return done({ id: result.data.id });
}

export async function addDelivery(memberId: string, input: unknown): Promise<ActionResult> {
  const { supabase, org, can } = await requireOrg();
  if (!can("deliveries.write") || !uuid.safeParse(memberId).success) return fail("forbidden");
  const { data, error } = parse(deliverySchema, input);
  if (error) return error;
  // amount and currency are set by the database
  const result = await supabase.from("member_entries").insert({
    organization_id: org.id, member_id: memberId, kind: "delivery", entry_date: data.entry_date, material: data.material,
    quantity: Number(data.quantity), unit: data.unit, unit_price: Number(data.unit_price), amount: 0, note: data.note || null,
  } as never);
  if (result.error) return failFrom(result.error);
  refresh();
  return done();
}

export async function addMemberPayment(memberId: string, input: unknown): Promise<ActionResult> {
  const { supabase, org, can } = await requireOrg();
  if (!can("members.write") || !uuid.safeParse(memberId).success) return fail("forbidden");
  const { data, error } = parse(memberPaymentSchema, input);
  if (error) return error;
  const result = await supabase.from("member_entries").insert({
    organization_id: org.id, member_id: memberId, kind: "payment", entry_date: data.entry_date, amount: Number(data.amount), note: data.note || null,
  } as never);
  if (result.error) return failFrom(result.error);
  refresh();
  return done();
}

export async function voidEntry(id: string): Promise<ActionResult> {
  const { supabase, org, can } = await requireOrg();
  if (!can("members.write")) return fail("forbidden");
  const result = await supabase.from("member_entries").update({ voided_at: new Date().toISOString() }).eq("id", id).eq("organization_id", org.id);
  if (result.error) return failFrom(result.error);
  refresh();
  return done();
}
