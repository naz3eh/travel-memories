import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseConfiguration } from "./environment";

export async function createServerSupabase(): Promise<SupabaseClient | null> {
  const configuration = getSupabaseConfiguration();
  if (!configuration) return null;
  const cookieStore = await cookies();
  return createServerClient(
    configuration.url,
    configuration.anonKey,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet: { name: string; value: string; options?: Record<string, unknown> }[]) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options as Parameters<typeof cookieStore.set>[2]),
            );
          } catch {
            // Ignored in Server Components where response cookies are read-only
          }
        },
      },
    },
  );
}
