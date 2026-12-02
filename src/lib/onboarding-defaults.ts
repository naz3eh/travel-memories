import type { User } from "@supabase/supabase-js";
import { COUNTRY_MAP } from "./countries";

export function localeHomeCountry(locale: string): string {
  try {
    const parsed = new Intl.Locale(locale);
    const region = parsed.region ?? parsed.maximize().region;
    return region && COUNTRY_MAP[region] ? region : "";
  } catch { return ""; }
}

/** Display metadata only. Authorization always uses the verified session ID. */
export function googleProfileDefaults(user: Pick<User, "id" | "user_metadata">) {
  const metadata = user.user_metadata;
  const displayName = String(metadata.full_name || metadata.name || "Traveller").trim().slice(0, 80);
  const base = displayName.normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "traveller";
  const username = `${base.slice(0, 21)}_${user.id.replace(/-/g, "").slice(0, 8)}`;
  let avatarUrl: string | undefined;
  try {
    const url = new URL(String(metadata.avatar_url || metadata.picture || ""));
    if (url.protocol === "https:") avatarUrl = url.toString();
  } catch { /* Older email accounts may not have a photo yet. */ }
  return { displayName: displayName || "Traveller", username, avatarUrl };
}
