import "server-only";
import { requireOrg } from "@/lib/auth/context";
import { getProductOptions } from "@/features/products/queries";
import { getMembers } from "@/features/orders/queries";

export async function getBatchFormData() {
  const { supabase, org } = await requireOrg();
  const [products, members, orders] = await Promise.all([
    getProductOptions(), getMembers(),
    supabase.from("orders").select("id, number, buyers(company_name)").eq("organization_id", org.id).in("status", ["requested", "confirmed", "in_production"]).order("order_date", { ascending: false }).limit(100),
  ]);
  return {
    products: products.map((p) => ({ value: p.id, label: `${p.name} (${p.sku})` })),
    members: members.map((m) => ({ value: m.id, label: m.name })),
    orders: (orders.data ?? []).map((o) => ({ value: o.id, label: `${o.number} · ${o.buyers?.company_name}` })),
  };
}
