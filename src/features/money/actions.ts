"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireOrg } from "@/lib/auth/context";
import { done, fail, failFrom, parse, type ActionResult } from "@/lib/utils/action";
import { uuid } from "@/lib/validations/common";
import { orderPaymentSchema } from "./schemas";

export async function addOrderPayment(orderId: string, input: unknown): Promise<ActionResult> {
  const { supabase, org, can } = await requireOrg();
  if (!can("payments.write") || !uuid.safeParse(orderId).success) return fail("forbidden");
  const { data, error } = parse(orderPaymentSchema, input);
  if (error) return error;
  const result = await supabase.from("order_payments").insert({
    organization_id: org.id, order_id: orderId, amount: Number(data.amount), paid_on: data.paid_on, method: data.method as z.infer<typeof orderPaymentSchema>["method"], note: data.note || null,
  });
  if (result.error) return failFrom(result.error);
  revalidatePath("/", "layout");
  return done();
}

export async function voidOrderPayment(id: string): Promise<ActionResult> {
  const { supabase, org, can } = await requireOrg();
  if (!can("payments.write")) return fail("forbidden");
  const result = await supabase.from("order_payments").update({ voided_at: new Date().toISOString() }).eq("id", id).eq("organization_id", org.id);
  if (result.error) return failFrom(result.error);
  revalidatePath("/", "layout");
  return done();
}
