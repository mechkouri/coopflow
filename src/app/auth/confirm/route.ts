import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/features/auth/schemas";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const supabase = await createClient();
  const code = params.get("code");
  const tokenHash = params.get("token_hash");
  const result = code ? await supabase.auth.exchangeCodeForSession(code)
    : tokenHash ? await supabase.auth.verifyOtp({ token_hash: tokenHash, type: params.get("type") as EmailOtpType })
    : { error: new Error("missing") };
  const path = result.error ? "/login?error=link" : safeNext(params.get("next"));
  return NextResponse.redirect(new URL(path, request.url));
}
