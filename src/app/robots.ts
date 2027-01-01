import type { MetadataRoute } from "next";
import { appUrl } from "@/lib/supabase/env";

export default function robots(): MetadataRoute.Robots {
  const privatePaths = ["/dashboard", "/products", "/categories", "/orders", "/production", "/inventory", "/buyers", "/traceability", "/analytics", "/notifications", "/settings", "/search", "/onboarding", "/invite", "/api", "/t/"];
  return {
    rules: { userAgent: "*", allow: "/c/", disallow: ["", "/fr", "/ar"].flatMap((prefix) => privatePaths.map((p) => `${prefix}${p}`)) },
    sitemap: `${appUrl}/sitemap.xml`,
  };
}
