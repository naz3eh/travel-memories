import type { User } from "@supabase/supabase-js";
import airportTimezones from "./airport-timezones.generated.json";
import { findAirport } from "./airports";
import { COUNTRY_MAP } from "./countries";
import { COUNTRY_ZONES } from "./importers/flight-time";
import { emailAliasHandle } from "./passport-handle";

/** An explicit locale region only. en-US is many browsers' default worldwide, so it says nothing about home. */
export function localeHomeCountry(locale: string): string {
  try {
    const parsed = new Intl.Locale(locale);
    const region = parsed.region;
    if (!region || (parsed.language === "en" && region === "US")) return "";
    return COUNTRY_MAP[region] ? region : "";
  } catch { return ""; }
}

// Browsers report either name for some zones (Asia/Kolkata or Asia/Calcutta).
function canonicalZone(zone: string): string {
  try { return new Intl.DateTimeFormat("en", { timeZone: zone }).resolvedOptions().timeZone; } catch { return zone; }
}

let zoneCountries: { exact: Map<string, string>; canonical: Map<string, string> } | undefined;
function zoneCountry(zone: string): string | undefined {
  if (!zoneCountries) {
    const exact = new Map<string, string>();
    for (const [code, countryZone] of Object.entries(COUNTRY_ZONES)) exact.set(countryZone, code);
    // Otherwise the country with the most catalog airports in that zone.
    for (const [catalogZone, codes] of airportTimezones as [string, string][]) {
      if (exact.has(catalogZone)) continue;
      const counts = new Map<string, number>();
      for (const iata of codes.split(" ")) {
        const country = findAirport(iata)?.countryCode;
        if (country) counts.set(country, (counts.get(country) ?? 0) + 1);
      }
      const top = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
      if (top) exact.set(catalogZone, top);
    }
    const canonical = new Map<string, string>();
    for (const [knownZone, code] of exact) {
      const key = canonicalZone(knownZone);
      if (!canonical.has(key)) canonical.set(key, code);
    }
    zoneCountries = { exact, canonical };
  }
  const code = zoneCountries.exact.get(zone) ?? zoneCountries.canonical.get(canonicalZone(zone));
  return code && COUNTRY_MAP[code] ? code : undefined;
}

/** Home from the device timezone first (Asia/Dubai → AE), then an explicit locale region. */
export function guessHomeCountry(timeZone: string | undefined, locale: string): string {
  return (timeZone && zoneCountry(timeZone)) || localeHomeCountry(locale);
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
