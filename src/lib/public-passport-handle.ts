import { unstable_cache } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import { getSupabaseConfiguration } from "./supabase/environment";
import { isPassportHandle } from "./passport-handle";
import demos from "./demo-passports.json";

/** Anonymous only: private aliases never enter a public cache or redirect. */
export const resolvePublicPassportHandle = unstable_cache(async (value: string): Promise<string> => {
  const handle = value.toLowerCase();
  if (!isPassportHandle(handle) || Object.hasOwn(demos, handle)) return handle;
  const configuration = getSupabaseConfiguration();
  if (!configuration) return handle;
  try {
    const client = createClient(configuration.url, configuration.anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
    });
    const { data, error } = await client.rpc("resolve_passport_handle", { p_handle: handle });
    return !error && typeof data === "string" && isPassportHandle(data) ? data : handle;
  } catch { return handle; }
}, ["public-passport-handles-v1"], { revalidate: 600, tags: ["public-cards"] });
