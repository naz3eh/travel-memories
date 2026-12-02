import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseConfiguration } from "./environment";

export function isSupabaseConfigured(): boolean {
  return getSupabaseConfiguration() !== null;
}

let cachedClient: SupabaseClient | null = null;

export function createClient(): SupabaseClient | null {
  const configuration = getSupabaseConfiguration();
  if (!configuration) return null;
  if (!cachedClient) {
    cachedClient = createBrowserClient(
      configuration.url,
      configuration.anonKey,
    );
  }
  return cachedClient;
}
