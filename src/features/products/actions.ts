"use server";
import { revalidatePath } from "next/cache";
import { requireOrg } from "@/lib/auth/context";
import { done, fail, failFrom, parse, type ActionResult } from "@/lib/utils/action";
import { toTranslations } from "@/lib/utils/translate";
import { uploadFile } from "@/lib/utils/upload";
import { nullify, uuid } from "@/lib/validations/common";
import { categorySchema, parseSpecs, productSchema } from "./schemas";

const refresh = () => revalidatePath("/", "layout");

export async function saveProduct(id: string | null, input: unknown): Promise<ActionResult> {
  const { supabase, org, can } = await requireOrg();
  if (!can("products.write")) return fail("forbidden");
  const { data, error } = parse(productSchema, input);
  if (error) return error;
  const { name_fr, short_description_fr, description_fr, name_ar, short_description_ar, description_ar, ...fields } = data;
  const row = {
    ...nullify(fields),
    translations: toTranslations({ name_fr, short_description_fr, description_fr, name_ar, short_description_ar, description_ar }),
    name: data.name, sku: data.sku, unit: data.unit, currency: data.currency, status: data.status, is_public: data.is_public,
    wholesale_price: Number(data.wholesale_price), moq: Number(data.moq), lead_time_days: Number(data.lead_time_days),
    low_stock_threshold: Number(data.low_stock_threshold), category_id: data.category_id || null, specifications: parseSpecs(data.specifications),
  };
  const result = id
    ? await supabase.from("products").update(row).eq("id", id).eq("organization_id", org.id).select("id").single()
    : await supabase.from("products").insert({ ...row, organization_id: org.id }).select("id").single();
  if (result.error) {
    if (result.error.code === "23505") return { ok: false, error: "duplicate_sku", fields: { sku: "unique" } };
    return failFrom(result.error);
  }
  refresh();
  return done({ id: result.data.id });
}

export async function setProductStatus(ids: string[], status: "active" | "archived"): Promise<ActionResult> {
  const { supabase, org, can } = await requireOrg();
  if (!can("products.write") || !["active", "archived"].includes(status) || !ids.every((id) => uuid.safeParse(id).success)) return fail("forbidden");
  const result = await supabase.from("products").update(status === "archived" ? { status, is_public: false } : { status }).in("id", ids).eq("organization_id", org.id);
  if (result.error) return failFrom(result.error);
  refresh();
  return done();
}

/** Only products never used in orders, stock or production can be removed; the database enforces it. */
export async function deleteProduct(id: string): Promise<ActionResult> {
  const { supabase, org, can } = await requireOrg();
  if (!can("products.delete")) return fail("forbidden");
  const images = await supabase.from("product_images").select("path").eq("product_id", id).eq("organization_id", org.id);
  const result = await supabase.from("products").delete().eq("id", id).eq("organization_id", org.id);
  if (result.error) return failFrom(result.error);
  const stored = (images.data ?? []).map((i) => i.path).filter((p) => !p.startsWith("/"));
  if (stored.length) await supabase.storage.from("media").remove(stored);
  refresh();
  return done();
}

export async function addProductImage(productId: string, form: FormData): Promise<ActionResult> {
  const { supabase, org, can } = await requireOrg();
  if (!can("products.write")) return fail("forbidden");
  const existing = await supabase.from("product_images").select("position").eq("product_id", productId).eq("organization_id", org.id);
  if ((existing.data?.length ?? 0) >= 8) return fail("image_limit");
  const upload = await uploadFile(supabase, org.id, form.get("file"), "image");
  if (upload.error !== undefined) return fail(upload.error);
  const position = Math.max(-1, ...(existing.data ?? []).map((i) => i.position)) + 1;
  const result = await supabase.from("product_images").insert({ organization_id: org.id, product_id: productId, path: upload.path, position });
  if (result.error) {
    await supabase.storage.from("media").remove([upload.path]);
    return failFrom(result.error);
  }
  refresh();
  return done();
}

export async function removeProductImage(imageId: string): Promise<ActionResult> {
  const { supabase, org, can } = await requireOrg();
  if (!can("products.write")) return fail("forbidden");
  const result = await supabase.from("product_images").delete().eq("id", imageId).eq("organization_id", org.id).select("path").single();
  if (result.error) return failFrom(result.error);
  if (!result.data.path.startsWith("/")) await supabase.storage.from("media").remove([result.data.path]);
  refresh();
  return done();
}

export async function makePrimaryImage(imageId: string): Promise<ActionResult> {
  const { supabase, org, can } = await requireOrg();
  if (!can("products.write")) return fail("forbidden");
  const image = await supabase.from("product_images").select("product_id").eq("id", imageId).eq("organization_id", org.id).single();
  if (image.error) return failFrom(image.error);
  const all = await supabase.from("product_images").select("position").eq("product_id", image.data.product_id);
  const first = Math.min(0, ...(all.data ?? []).map((i) => i.position)) - 1;
  const result = await supabase.from("product_images").update({ position: first }).eq("id", imageId);
  if (result.error) return failFrom(result.error);
  refresh();
  return done();
}

export async function saveCategory(id: string | null, input: unknown): Promise<ActionResult> {
  const { supabase, org, can } = await requireOrg();
  if (!can("products.write")) return fail("forbidden");
  const { data, error } = parse(categorySchema, input);
  if (error) return error;
  const row = { name: data.name, description: data.description || null };
  const result = id
    ? await supabase.from("categories").update(row).eq("id", id).eq("organization_id", org.id)
    : await supabase.from("categories").insert({ ...row, organization_id: org.id });
  if (result.error) return failFrom(result.error);
  refresh();
  return done();
}

export async function deleteCategory(id: string): Promise<ActionResult> {
  const { supabase, org, can } = await requireOrg();
  if (!can("products.write")) return fail("forbidden");
  const result = await supabase.from("categories").delete().eq("id", id).eq("organization_id", org.id);
  if (result.error) return failFrom(result.error);
  refresh();
  return done();
}
