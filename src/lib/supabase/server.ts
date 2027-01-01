import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient as createAnon } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import type { Database } from "@/types/database";
import { supabaseKey, supabaseUrl } from "./env";

/** Client bound to the signed-in user's cookies. All queries run under RLS. */
export async function createClient() {
  const store = await cookies();
  return createServerClient<Database>(supabaseUrl, supabaseKey, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // Server Components cannot set cookies; the middleware refreshes sessions.
        }
      },
    },
  });
}

/** Anonymous client for public pages: never carries a user session. */
export function createPublicClient() {
  return createAnon<Database>(supabaseUrl, supabaseKey, { auth: { persistSession: false, autoRefreshToken: false } });
}
