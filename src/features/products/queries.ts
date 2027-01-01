import "server-only";
import { requireOrg } from "@/lib/auth/context";

export async function getCategories() {
  const { supabase, org } = await requireOrg();
  const { data, error } = await supabase.from("categories").select("id, name, description").eq("organization_id", org.id).order("sort_order").order("name");
  if (error) throw error;
  return data;
}

export async function getProductOptions() {
  const { supabase, org } = await requireOrg();
  const { data, error } = await supabase.from("products").select("id, name, sku, unit, wholesale_price, currency, moq")
    .eq("organization_id", org.id).neq("status", "archived").order("name").limit(1000);
  if (error) throw error;
  return data;
}
