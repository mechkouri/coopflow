import type { Metadata } from "next";
import { cookies } from "next/headers";
import { AppShell } from "@/components/layout/app-shell";
import { requireOrg } from "@/lib/auth/context";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, supabase, org, role, memberships } = await requireOrg();
  const [profile, pending, low, unread] = await Promise.all([
    supabase.from("profiles").select("full_name").eq("id", user.id).single(),
    supabase.from("orders").select("id", { count: "exact", head: true }).eq("organization_id", org.id).eq("status", "requested"),
    supabase.from("product_stock").select("product_id, products!inner(status, low_stock_threshold)", { count: "exact", head: true })
      .eq("organization_id", org.id).eq("is_low", true).eq("products.status", "active").gt("products.low_stock_threshold", 0),
    supabase.from("notifications").select("id", { count: "exact", head: true }).eq("organization_id", org.id).is("read_at", null),
  ]);
  return (
    <AppShell
      userName={profile.data?.full_name || user.email || ""} role={role}
      org={{ id: org.id, name: org.name, slug: org.slug, city: org.city }}
      organizations={memberships.map((m) => ({ id: m.organization.id, name: m.organization.name }))}
      counts={{ orders: pending.count ?? 0, low: low.count ?? 0, unread: unread.count ?? 0 }}
      collapsedDefault={(await cookies()).get("cf_sidebar")?.value === "closed"}>
      {children}
    </AppShell>
  );
}
