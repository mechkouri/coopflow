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
  const [buyers, products, members] = await Promise.all([
    supabase.from("buyers").select("id, company_name").eq("organization_id", org.id).is("archived_at", null).order("company_name").limit(1000),
    getProductOptions(),
    getMembers(),
  ]);
  return { buyers: buyers.data ?? [], products, members };
}
