import "server-only";
import { requireOrg } from "@/lib/auth/context";
import { getProductOptions } from "@/features/products/queries";

export async function getMembers() {
  const { supabase, org } = await requireOrg();
  const { data, error } = await supabase.from("memberships").select("user_id, role, profiles(full_name, email)").eq("organization_id", org.id).order("created_at");
  if (error) throw error;
  return data.map((m) => ({ id: m.user_id, role: m.role, name: m.profiles?.full_name || m.profiles?.email || "—", email: m.profiles?.email ?? "" }));
}

export async function getOrderFormData() {
  const { supabase, org } = await requireOrg();
  const [buyers, products, members, levels, recent] = await Promise.all([
    supabase.from("buyers").select("id, company_name").eq("organization_id", org.id).is("archived_at", null).order("company_name").limit(1000),
    getProductOptions(),
    getMembers(),
    supabase.from("product_stock_health").select("product_id, quantity").eq("organization_id", org.id).limit(1000),
    supabase.from("orders").select("id, buyer_id").eq("organization_id", org.id).neq("status", "cancelled").order("order_date", { ascending: false }).order("number", { ascending: false }).limit(500),
  ]);
  const stock = Object.fromEntries((levels.data ?? []).map((l) => [l.product_id, Number(l.quantity)]));
  // newest first, so the first order seen for a buyer is their latest
  const lastOrders: Record<string, string> = {};
  for (const o of recent.data ?? []) lastOrders[o.buyer_id] ??= o.id;
  return { buyers: buyers.data ?? [], products, members, stock, lastOrders };
}
