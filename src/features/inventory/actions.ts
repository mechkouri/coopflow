"use server";
import { revalidatePath } from "next/cache";
import { requireOrg } from "@/lib/auth/context";
import { done, fail, failFrom, parse, type ActionResult } from "@/lib/utils/action";
import { uuid } from "@/lib/validations/common";
import { locationSchema, movementSchema } from "./schemas";

const refresh = () => revalidatePath("/", "layout");

/** `key` identifies one submission of the form, so a repeated request cannot move stock twice. */
export async function recordMovement(key: string, input: unknown): Promise<ActionResult> {
  const { supabase, org, can } = await requireOrg();
  if (!can("inventory.write") || !uuid.safeParse(key).success) return fail("forbidden");
  const { data, error } = parse(movementSchema, input);
  if (error) return error;
  const common = { p_org: org.id, p_product: data.product_id, p_quantity: Number(data.quantity), p_note: data.note, p_key: key };
  const result = data.type === "transfer"
    ? await supabase.rpc("transfer_stock", { ...common, p_from: data.location_id, p_to: data.to_location_id })
    : await supabase.rpc("record_movement", { ...common, p_location: data.location_id, p_type: data.type });
  if (result.error) return failFrom(result.error);
  refresh();
  return done();
}

export async function saveLocation(id: string | null, input: unknown): Promise<ActionResult> {
  const { supabase, org, can } = await requireOrg();
  if (!can("inventory.write")) return fail("forbidden");
  const { data, error } = parse(locationSchema, input);
  if (error) return error;
  const result = id
    ? await supabase.from("inventory_locations").update({ name: data.name }).eq("id", id).eq("organization_id", org.id)
    : await supabase.from("inventory_locations").insert({ organization_id: org.id, name: data.name });
  if (result.error) return failFrom(result.error);
  refresh();
  return done();
}
