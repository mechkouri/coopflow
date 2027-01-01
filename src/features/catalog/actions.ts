"use server";
import { createHmac } from "node:crypto";
import { headers } from "next/headers";
import { createPublicClient } from "@/lib/supabase/server";
import { isConfigured } from "@/lib/supabase/env";
import { clientAddress } from "@/lib/utils/client-address";
import { done, fail, failFrom, parse, type ActionResult } from "@/lib/utils/action";
import { inquirySchema } from "./schemas";

export async function submitInquiry(slug: string, input: unknown): Promise<ActionResult> {
  if (!isConfigured) return fail("not_configured");
  const { data, error } = parse(inquirySchema, input);
  if (error) return error;
  // A keyed hash, so that no network address is stored.
  const address = clientAddress(await headers(), process.env.PROXY_KEY);
  const client = createHmac("sha256", process.env.RATE_LIMIT_SALT || "coopflow").update(address).digest("hex");
  const { website_url: _honeypot, ...payload } = data;
  void _honeypot;
  const result = await createPublicClient().rpc("submit_quote_request", { p_slug: slug, p: payload, p_client: client });
  return result.error ? failFrom(result.error) : done();
}
