"use server";
import { requireOrg } from "@/lib/auth/context";
import { listParams } from "@/lib/utils/query";

export type SearchHit = { href: string; label: string; detail?: string; group: "products" | "orders" | "buyers" | "production" };

/** A few matches of each kind for the command menu, limited to the active cooperative. */
export async function quickSearch(term: string): Promise<SearchHit[]> {
  const { q } = listParams({ q: String(term) }, [], { column: "name", ascending: true });
  if (q.length < 2) return [];
  const { supabase, org } = await requireOrg();
  const like = `%${q}%`;
  const [products, orders, buyers, batches] = await Promise.all([
    supabase.from("products").select("id, name, sku").eq("organization_id", org.id).or(`name.ilike.${like},sku.ilike.${like}`).limit(5),
    supabase.from("orders").select("id, number, buyers(company_name)").eq("organization_id", org.id).ilike("number", like).limit(5),
    supabase.from("buyers").select("id, company_name, city").eq("organization_id", org.id).ilike("company_name", like).limit(5),
    supabase.from("production_batches").select("id, number").eq("organization_id", org.id).ilike("number", like).limit(5),
  ]);
  return [
    ...(products.data ?? []).map((p) => ({ group: "products" as const, href: `/products/${p.id}`, label: p.name, detail: p.sku })),
    ...(orders.data ?? []).map((o) => ({ group: "orders" as const, href: `/orders/${o.id}`, label: o.number, detail: o.buyers?.company_name })),
    ...(buyers.data ?? []).map((b) => ({ group: "buyers" as const, href: `/buyers/${b.id}`, label: b.company_name, detail: b.city ?? undefined })),
    ...(batches.data ?? []).map((b) => ({ group: "production" as const, href: `/production/${b.id}`, label: b.number })),
  ];
}
