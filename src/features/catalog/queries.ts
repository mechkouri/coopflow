import "server-only";
import { cache } from "react";
import { createPublicClient } from "@/lib/supabase/server";
import { isConfigured } from "@/lib/supabase/env";
import type { Spec } from "@/features/products/schemas";
import type { Translations } from "@/lib/utils/translate";

export type PublicProduct = {
  id: string; name: string; short_description: string | null; description: string | null; category: string | null; unit: string; moq: number;
  lead_time_days: number; origin: string | null; specifications: Spec[]; price: number | null; currency: string | null; images: string[];
  translations?: Translations | null;
};
export type PublicCatalog = {
  organization: {
    name: string; slug: string; description: string | null; city: string | null; country: string; logo_path: string | null; banner_path: string | null;
    website: string | null; contact_email: string | null; contact_phone: string | null; address: string | null;
  };
  headline: string | null; intro: string | null; show_prices: boolean; inquiries_enabled: boolean; products: PublicProduct[];
};

export const getCatalog = cache(async (slug: string): Promise<PublicCatalog | null> => {
  if (!isConfigured || !/^[a-z0-9-]{1,80}$/.test(slug)) return null;
  const { data, error } = await createPublicClient().rpc("get_public_catalog", { p_slug: slug });
  if (error) throw error;
  return data as unknown as PublicCatalog | null;
});
