import { createServerClient, type CookieOptions } from "@supabase/ssr";
import createIntlMiddleware from "next-intl/middleware";
import type { NextRequest } from "next/server";
import { routing } from "@/lib/i18n/routing";
import { isConfigured, supabaseKey, supabaseUrl } from "@/lib/supabase/env";

const intl = createIntlMiddleware(routing);

export async function middleware(request: NextRequest) {
  const refreshed: { name: string; value: string; options: CookieOptions }[] = [];
  const headers: Record<string, string> = {};

  if (isConfigured) {
    // Refresh the session before the page renders, so Server Components see the new token.
    // Authorization itself happens in pages, actions and row level security.
    const supabase = createServerClient(supabaseUrl, supabaseKey, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list, extra) => {
          list.forEach((cookie) => {
            request.cookies.set(cookie.name, cookie.value);
            refreshed.push(cookie);
          });
          Object.assign(headers, extra);
        },
      },
    });
    await supabase.auth.getUser();
  }

  const response = intl(request);
  refreshed.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
  Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
  return response;
}

// Named middleware, not proxy: the Cloudflare adapter only supports the edge runtime reliably.
export const config = { matcher: ["/((?!api|auth/confirm|_next|_vercel|.*\\..*).*)"] };
