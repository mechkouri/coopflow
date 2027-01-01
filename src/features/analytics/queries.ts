import "server-only";
import { requireOrg } from "@/lib/auth/context";

export type Report = {
  sales_totals: { currency: string; total: number; orders: number }[];
  sales_by_month: { month: string; currency: string; total: number }[];
  by_product: { name: string; currency: string; quantity: number; unit: string; total: number }[];
  by_category: { name: string | null; currency: string; total: number }[];
  by_buyer: { name: string; currency: string; orders: number; total: number }[];
  orders_by_status: Record<string, number>;
  pending_orders: number; active_products: number; batches_active: number; batches_completed: number;
  low_stock: { id: string; name: string; unit: string; quantity: number }[];
  stock_by_unit: { unit: string; quantity: number }[];
  production: { completed: number; rejected: number; on_time: number; late: number };
};

export async function getReport(from: string, to: string): Promise<Report> {
  const { supabase, org } = await requireOrg();
  const { data, error } = await supabase.rpc("org_report", { p_org: org.id, p_from: from, p_to: to });
  if (error) throw error;
  return data as unknown as Report;
}
