import { NextResponse, type NextRequest } from "next/server";
import { getMemberships, getUser, requireOrg } from "@/lib/auth/context";
import { toCsv } from "@/lib/utils/csv";
import { getReport } from "@/features/analytics/queries";
import { resolveRange } from "@/features/analytics/range";

// Each export reads through the signed-in user's session, so row level security applies.
export async function GET(request: NextRequest, { params }: { params: Promise<{ report: string }> }) {
  if (!(await getUser()) || !(await getMemberships()).length) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { report } = await params;
  const { supabase, org } = await requireOrg();
  const LIMIT = 5000;
  let csv: string;

  if (report === "orders") {
    const { data, error } = await supabase.from("orders").select("number, status, order_date, expected_delivery, currency, subtotal, discount_amount, tax_total, shipping_amount, total, buyers(company_name)")
      .eq("organization_id", org.id).order("order_date", { ascending: false }).limit(LIMIT);
    if (error) throw error;
    csv = toCsv(["number", "buyer", "status", "order_date", "expected_delivery", "currency", "subtotal", "discount", "tax", "shipping", "total"],
      data.map((o) => [o.number, o.buyers?.company_name, o.status, o.order_date, o.expected_delivery, o.currency, o.subtotal, o.discount_amount, o.tax_total, o.shipping_amount, o.total]));
  } else if (report === "buyers") {
    const { data, error } = await supabase.from("buyers").select("company_name, contact_name, email, phone, country, city, buyer_type, category").eq("organization_id", org.id).order("company_name").limit(LIMIT);
    if (error) throw error;
    csv = toCsv(["company", "contact", "email", "phone", "country", "city", "type", "category"], data.map((b) => Object.values(b)));
  } else if (report === "inventory") {
    const { data, error } = await supabase.from("products").select("sku, name, unit, low_stock_threshold, stock_levels(quantity, inventory_locations(name))").eq("organization_id", org.id).neq("status", "archived").order("name").limit(LIMIT);
    if (error) throw error;
    csv = toCsv(["sku", "product", "location", "quantity", "unit", "low_stock_threshold"],
      data.flatMap((p) => (p.stock_levels.length ? p.stock_levels : [{ quantity: 0, inventory_locations: null }]).map((s) => [p.sku, p.name, s.inventory_locations?.name, s.quantity, p.unit, p.low_stock_threshold])));
  } else if (report === "movements") {
    const { data, error } = await supabase.from("inventory_movements").select("created_at, type, quantity, unit, note, products(sku, name), inventory_locations(name)").eq("organization_id", org.id).order("created_at", { ascending: false }).limit(LIMIT);
    if (error) throw error;
    csv = toCsv(["date", "sku", "product", "location", "type", "quantity", "unit", "note"], data.map((m) => [m.created_at, m.products?.sku, m.products?.name, m.inventory_locations?.name, m.type, m.quantity, m.unit, m.note]));
  } else if (report === "production") {
    const { data, error } = await supabase.from("production_batches").select("number, status, planned_quantity, target_quantity, completed_quantity, rejected_quantity, unit, start_date, expected_date, completed_at, products(name)").eq("organization_id", org.id).order("created_at", { ascending: false }).limit(LIMIT);
    if (error) throw error;
    csv = toCsv(["number", "product", "status", "planned", "target", "completed", "rejected", "unit", "start", "expected", "completed_at"],
      data.map((b) => [b.number, b.products?.name, b.status, b.planned_quantity, b.target_quantity, b.completed_quantity, b.rejected_quantity, b.unit, b.start_date, b.expected_date, b.completed_at]));
  } else if (report === "sales") {
    const q = request.nextUrl.searchParams;
    const range = resolveRange({ range: "custom", from: q.get("from") ?? undefined, to: q.get("to") ?? undefined }, org.timezone);
    const data = await getReport(range.from, range.to);
    csv = toCsv(["group", "name", "currency", "quantity", "total"], [
      ...data.by_product.map((p) => ["product", p.name, p.currency, p.quantity, p.total]),
      ...data.by_category.map((c) => ["category", c.name, c.currency, null, c.total]),
      ...data.by_buyer.map((b) => ["buyer", b.name, b.currency, null, b.total]),
      ...data.sales_by_month.map((m) => ["month", m.month, m.currency, null, m.total]),
    ]);
  } else {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  return new NextResponse(csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="coopflow-${report}.csv"`, "Cache-Control": "no-store" },
  });
}
