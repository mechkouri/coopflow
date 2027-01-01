import "server-only";
import { requireOrg } from "@/lib/auth/context";

export async function getLocations() {
  const { supabase, org } = await requireOrg();
  const { data, error } = await supabase.from("inventory_locations").select("id, name, is_default").eq("organization_id", org.id).order("is_default", { ascending: false }).order("name");
  if (error) throw error;
  return data;
}
