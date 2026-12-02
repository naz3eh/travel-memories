import { unstable_cache } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import { isSupabaseConfigured } from "./supabase/client";
import { isPassportHandle } from "./passport-handle";
import demos from "./demo-passports.json";

/** Anonymous only: private aliases never enter a public cache or redirect. */
export const resolvePublicPassportHandle = unstable_cache(async (value: string): Promise<string> => {
  const handle = value.toLowerCase();
  if (!isPassportHandle(handle) || Object.hasOwn(demos, handle) || !isSupabaseConfigured()) return handle;
  const client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.rpc("resolve_passport_handle", { p_handle: handle });
  return !error && typeof data === "string" && isPassportHandle(data) ? data : handle;
}, ["public-passport-handles-v1"], { revalidate: 600, tags: ["public-cards"] });
