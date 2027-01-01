import type { MetadataRoute } from "next";
import { createPublicClient } from "@/lib/supabase/server";
import { isConfigured } from "@/lib/supabase/env";
import { alternates } from "@/lib/utils/seo";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (!isConfigured) return [];
  const { data } = await createPublicClient().rpc("list_public_catalogs");
  return ((data ?? []) as { slug: string; updated_at: string }[]).map((c) => {
    const { canonical, languages } = alternates("en", `/c/${c.slug}`);
    return { url: canonical, lastModified: c.updated_at, alternates: { languages } };
  });
}
