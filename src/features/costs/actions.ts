"use server";
import { revalidatePath } from "next/cache";
import { requireOrg } from "@/lib/auth/context";
import { done, fail, failFrom, parse, type ActionResult } from "@/lib/utils/action";
import { uuid } from "@/lib/validations/common";
import { costSchema } from "./schemas";

export async function saveCosts(productId: string, input: unknown): Promise<ActionResult> {
  const { supabase, org, can } = await requireOrg();
  if (!can("costs.write") || !uuid.safeParse(productId).success) return fail("forbidden");
  const { data, error } = parse(costSchema, input);
  if (error) return error;
  const result = await supabase.from("product_costs").upsert({
    product_id: productId, organization_id: org.id, material: Number(data.material), packaging: Number(data.packaging),
    labour: Number(data.labour), other: Number(data.other), updated_at: new Date().toISOString(),
  });
  if (result.error) return failFrom(result.error);
  revalidatePath("/", "layout");
  return done();
}
