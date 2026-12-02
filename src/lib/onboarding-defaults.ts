import type { User } from "@supabase/supabase-js";
import { COUNTRY_MAP } from "./countries";
import { emailAliasHandle } from "./passport-handle";

export function localeHomeCountry(locale: string): string {
  try {
    const parsed = new Intl.Locale(locale);
    const region = parsed.region ?? parsed.maximize().region;
    return region && COUNTRY_MAP[region] ? region : "";
  } catch { return ""; }
}

/** Display metadata only. Authorization always uses the verified session ID. */
export function googleProfileDefaults(user: Pick<User, "id" | "email" | "user_metadata">) {
  const metadata = user.user_metadata;
  const displayName = String(metadata.full_name || metadata.name || "Traveller").trim().slice(0, 80);
  const username = emailAliasHandle(user.email);
  let avatarUrl: string | undefined;
  try {
    const url = new URL(String(metadata.avatar_url || metadata.picture || ""));
    if (url.protocol === "https:") avatarUrl = url.toString();
  } catch { /* Older email accounts may not have a photo yet. */ }
  return { displayName: displayName || "Traveller", username, avatarUrl };
}
