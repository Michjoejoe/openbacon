import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { supabaseEnv } from "../auth/config";

// Supabase as the signed-in person, for server components, route handlers and actions.
// Uses the anon key, so row-level security decides what they can see. Returns null when
// Supabase isn't configured (demo mode).
export async function createClient() {
  const env = supabaseEnv();
  if (!env) return null;
  const cookieStore = await cookies();
  return createServerClient(env.url, env.anonKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (cookiesToSet) => {
        try {
          for (const { name, value, options } of cookiesToSet) cookieStore.set(name, value, options);
        } catch {
          // Server components can't set cookies. The middleware refreshes the session instead.
        }
      },
    },
  });
}
