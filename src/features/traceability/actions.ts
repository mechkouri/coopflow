"use server";
import { revalidatePath } from "next/cache";
import { requireOrg } from "@/lib/auth/context";
import { done, fail, failFrom, parse, type ActionResult } from "@/lib/utils/action";
import { uuid } from "@/lib/validations/common";
import { uploadFile } from "@/lib/utils/upload";
import { bestBeforeSchema, publicationSchema } from "./schemas";

const refresh = () => revalidatePath("/", "layout");

export async function savePublication(batchId: string, input: unknown): Promise<ActionResult> {
  const { supabase, org, can } = await requireOrg();
  if (!can("traceability.write")) return fail("forbidden");
  const { data, error } = parse(publicationSchema, input);
  if (error) return error;
  const existing = await supabase.from("batch_publications").select("batch_id").eq("batch_id", batchId).eq("organization_id", org.id).maybeSingle();
  const row = { ...data, story: data.story || null };
  const result = existing.data
    ? await supabase.from("batch_publications").update(row).eq("batch_id", batchId).eq("organization_id", org.id)
    : await supabase.from("batch_publications").insert({ ...row, batch_id: batchId, organization_id: org.id });
  if (result.error) return failFrom(result.error);
  refresh();
  return done();
}

export async function saveBestBefore(batchId: string, input: unknown): Promise<ActionResult> {
  const { supabase, can } = await requireOrg();
  if (!can("production.write") || !uuid.safeParse(batchId).success) return fail("forbidden");
  const { data, error } = parse(bestBeforeSchema, input);
  if (error) return error;
  const result = await supabase.rpc("set_best_before", { p_batch: batchId, p_date: data.best_before || null });
  if (result.error) return failFrom(result.error);
  refresh();
  return done();
}

export async function rotateToken(batchId: string): Promise<ActionResult> {
  const { supabase, can } = await requireOrg();
  if (!can("traceability.write")) return fail("forbidden");
  const result = await supabase.rpc("rotate_trace_token", { p_batch: batchId });
  if (result.error) return failFrom(result.error);
  refresh();
  return done();
}

export async function addDocument(batchId: string, form: FormData): Promise<ActionResult> {
  const { supabase, org, can } = await requireOrg();
  if (!can("traceability.write")) return fail("forbidden");
  const title = String(form.get("title") ?? "").trim().slice(0, 160);
  if (!title) return fail("title_required");
  const upload = await uploadFile(supabase, org.id, form.get("file"), "document");
  if (upload.error !== undefined) return fail(upload.error);
  const result = await supabase.from("batch_documents").insert({ organization_id: org.id, batch_id: batchId, title, path: upload.path });
  if (result.error) {
    await supabase.storage.from("documents").remove([upload.path]);
    return failFrom(result.error);
  }
  refresh();
  return done();
}

export async function setDocumentPublic(id: string, isPublic: boolean): Promise<ActionResult> {
  const { supabase, org, can } = await requireOrg();
  if (!can("traceability.write")) return fail("forbidden");
  const result = await supabase.from("batch_documents").update({ is_public: isPublic }).eq("id", id).eq("organization_id", org.id);
  if (result.error) return failFrom(result.error);
  refresh();
  return done();
}

export async function removeDocument(id: string): Promise<ActionResult> {
  const { supabase, org, can } = await requireOrg();
  if (!can("traceability.write")) return fail("forbidden");
  const result = await supabase.from("batch_documents").delete().eq("id", id).eq("organization_id", org.id).select("path").single();
  if (result.error) return failFrom(result.error);
  await supabase.storage.from("documents").remove([result.data.path]);
  refresh();
  return done();
}
