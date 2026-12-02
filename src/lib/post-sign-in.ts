import type { SupabaseClient, User } from "@supabase/supabase-js";
import { postSignInPath } from "./auth-routing";
import { emailAliasHandle } from "./passport-handle";
import { isSharedDatabasePreview } from "./shared-preview";

/** Called only after getUser/exchangeCode verifies the Supabase identity. */
export async function resolvePostSignIn(client: SupabaseClient, user: User, next: string | null): Promise<string> {
  // This RPC only acts on explicit auto_v1 provenance, never on a numeric pattern.
  // An unavailable additive migration must not break existing sign-in.
  if (!isSharedDatabasePreview()) {
    const migration = await client.rpc("migrate_my_generated_handle", { p_alias: emailAliasHandle(user.email) });
    if (migration.error && !["PGRST202", "42883"].includes(migration.error.code)) {
      console.warn("Generated handle was preserved", { code: migration.error.code });
    }
  }
  const profile = await client.from("profiles").select("username").eq("id", user.id).maybeSingle();
  if (profile.error) throw profile.error;
  const username = typeof profile.data?.username === "string" ? profile.data.username : null;
  let hasCountries = false;
  if (username) {
    const countries = await client.from("visited_countries").select("country_code").eq("profile_id", user.id).eq("status", "visited").limit(1);
    if (countries.error) throw countries.error;
    hasCountries = Boolean(countries.data?.length);
  }
  return postSignInPath(username, hasCountries, next);
}
