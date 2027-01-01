"use server";
import { revalidatePath } from "next/cache";
import { requireOrg } from "@/lib/auth/context";
import { done, fail, failFrom, parse, type ActionResult } from "@/lib/utils/action";
import { uuid } from "@/lib/validations/common";
import { orderStatuses, type OrderStatus } from "@/lib/validations/options";
import { orderSchema } from "./schemas";

const refresh = () => revalidatePath("/", "layout");

export async function saveOrder(id: string | null, input: unknown): Promise<ActionResult> {
  const { supabase, org, can } = await requireOrg();
  if (!can("orders.write")) return fail("forbidden");
  const { data, error } = parse(orderSchema, input);
  if (error) return error;
  const result = await supabase.rpc("save_order", { p_org: org.id, p_order: id, p: data });
  if (result.error) return failFrom(result.error);
  refresh();
  return done({ id: result.data });
}

export async function setOrderStatus(id: string, status: OrderStatus): Promise<ActionResult> {
  const { supabase, can } = await requireOrg();
  if (!can("orders.write") || !uuid.safeParse(id).success || !orderStatuses.includes(status)) return fail("forbidden");
  const result = await supabase.rpc("set_order_status", { p_order: id, p_status: status });
  if (result.error) return failFrom(result.error);
  refresh();
  return done();
}

export async function linkBatch(orderId: string, batchId: string, link: boolean): Promise<ActionResult> {
  const { supabase } = await requireOrg();
  const result = await supabase.rpc("link_order_batch", { p_order: orderId, p_batch: batchId, p_link: link });
  if (result.error) return failFrom(result.error);
  refresh();
  return done();
}

export async function setQuoteStatus(id: string, status: "reviewing" | "rejected" | "spam" | "new"): Promise<ActionResult> {
  const { supabase } = await requireOrg();
  const result = await supabase.rpc("set_quote_status", { p_id: id, p_status: status });
  if (result.error) return failFrom(result.error);
  refresh();
  return done();
}

export async function convertQuote(id: string): Promise<ActionResult> {
  const { supabase } = await requireOrg();
  const result = await supabase.rpc("convert_quote_request", { p_id: id });
  if (result.error) return failFrom(result.error);
  refresh();
  return done({ id: result.data });
}
