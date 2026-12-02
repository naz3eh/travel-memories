import { createClient } from "@supabase/supabase-js";
import { isSupabaseConfigured } from "./supabase/client";
import { isPassportHandle } from "./passport-handle";
import demos from "./demo-passports.json";

/** Browser/server portable. Never load cookies or an owner session. */
export async function resolveAnonymousPassportHandle(value: string): Promise<string> {
  const handle = value.toLowerCase();
  if (!isPassportHandle(handle) || Object.hasOwn(demos, handle) || !isSupabaseConfigured()) return handle;
  try {
    const client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!.trim(), process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!.trim(), {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
    });
    const { data, error } = await client.rpc("resolve_passport_handle", { p_handle: handle });
    return !error && typeof data === "string" && isPassportHandle(data) ? data : handle;
  } catch { return handle; }
}
