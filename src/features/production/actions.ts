"use server";
import { revalidatePath } from "next/cache";
import { requireOrg } from "@/lib/auth/context";
import { done, fail, failFrom, parse, type ActionResult } from "@/lib/utils/action";
import { uuid } from "@/lib/validations/common";
import { batchStatuses, type BatchStatus } from "@/lib/validations/options";
import { batchSchema, progressSchema } from "./schemas";

const refresh = () => revalidatePath("/", "layout");

export async function saveBatch(id: string | null, input: unknown): Promise<ActionResult> {
  const { supabase, org, can } = await requireOrg();
  if (!can("production.write")) return fail("forbidden");
  const { data, error } = parse(batchSchema, input);
  if (error) return error;
  const result = await supabase.rpc("save_batch", { p_org: org.id, p_batch: id, p: data });
  if (result.error) return failFrom(result.error);
  refresh();
  return done({ id: result.data });
}

export async function setBatchStatus(id: string, status: BatchStatus): Promise<ActionResult> {
  const { supabase, can } = await requireOrg();
  if (!can("production.write") || !uuid.safeParse(id).success || !batchStatuses.includes(status)) return fail("forbidden");
  const result = await supabase.rpc("set_batch_status", { p_batch: id, p_status: status });
  if (result.error) return failFrom(result.error);
  refresh();
  return done();
}

export async function updateProgress(id: string, input: unknown): Promise<ActionResult> {
  const { supabase, can } = await requireOrg();
  if (!can("production.write")) return fail("forbidden");
  const { data, error } = parse(progressSchema, input);
  if (error) return error;
  const result = await supabase.rpc("update_batch_progress", { p_batch: id, p_completed: Number(data.completed), p_rejected: Number(data.rejected), p_note: data.note });
  if (result.error) return failFrom(result.error);
  refresh();
  return done();
}
