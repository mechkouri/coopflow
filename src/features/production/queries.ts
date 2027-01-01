import "server-only";
import { requireOrg } from "@/lib/auth/context";
import { getProductOptions } from "@/features/products/queries";
import { getMembers } from "@/features/orders/queries";
import { productionPlan } from "./plan";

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

export async function getProductionPlan() {
  const { supabase, org } = await requireOrg();
  // The API returns at most 1000 rows per request, so read every page: a partial sum would understate demand.
  const all = async <T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>) => {
    const rows: T[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await page(from, from + 999);
      if (error) throw error;
      rows.push(...(data ?? []));
      if ((data?.length ?? 0) < 1000) return rows;
    }
  };
  const [products, demand, stock, incoming] = await Promise.all([
    all((a, b) => supabase.from("products").select("id, name, sku, unit, low_stock_threshold").eq("organization_id", org.id).eq("status", "active").order("id").range(a, b)),
    all((a, b) => supabase.from("order_items").select("product_id, quantity, orders!inner(status)").eq("organization_id", org.id).in("orders.status", ["requested", "confirmed", "in_production", "ready"]).order("id").range(a, b)),
    all((a, b) => supabase.from("product_stock").select("product_id, quantity").eq("organization_id", org.id).order("product_id").range(a, b)),
    all((a, b) => supabase.from("production_batches").select("product_id, target_quantity").eq("organization_id", org.id).in("status", ["planned", "in_progress", "quality_check"]).order("id").range(a, b)),
  ]);
  return productionPlan(
    products.map((p) => ({ id: p.id, name: p.name, sku: p.sku, unit: p.unit, threshold: p.low_stock_threshold })),
    demand,
    stock.map((s) => ({ product_id: s.product_id!, quantity: s.quantity ?? 0 })),
    incoming.map((b) => ({ product_id: b.product_id, quantity: b.target_quantity })),
  );
}
