import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { calculateTravellerScore } from "@/lib/scoring";
import { getSupabaseConfiguration } from "@/lib/supabase/environment";
import type { ScoreBreakdown, TravellerPassportData } from "@/lib/types";
import { googleAvatarUrl } from "./avatar";

export type CompareScore = Pick<
  ScoreBreakdown,
  "travellerClass" | "tier" | "total" | "visitedCount" | "continentsCount" | "stampedCountriesCount" | "totalFlightKm"
>;

export interface ComparePassport {
  profile: { username: string; displayName: string; homeCountryCode: string; avatarUrl?: string };
  score: CompareScore;
  visitedCountryCodes: string[];
}

export interface CompareCandidate {
  username: string;
  displayName: string;
  homeCountryCode: string;
}

export function createPublicCompareClient(): SupabaseClient | null {
  const configuration = getSupabaseConfiguration();
  if (!configuration) return null;
  return createClient(configuration.url, configuration.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
  });
}

function camelize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(camelize);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [
    key.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase()), camelize(item),
  ]));
}

export async function searchPublicCompareCandidates(
  client: SupabaseClient,
  usernamePrefix: string,
): Promise<CompareCandidate[]> {
  const { data, error } = await client.from("profiles")
    .select("username, display_name, home_country_code")
    .eq("visibility", "public")
    .ilike("username", `${usernamePrefix}%`)
    .order("username", { ascending: true })
    .limit(10);
  if (error) throw error;
  return (data ?? []).map((profile) => ({
    username: profile.username,
    displayName: profile.display_name,
    homeCountryCode: profile.home_country_code,
  }));
}

export async function loadPublicComparePassport(
  client: SupabaseClient,
  username: string,
): Promise<ComparePassport | null> {
  const { data: visibleProfile, error: profileError } = await client.from("profiles")
    .select("username")
    .eq("username", username)
    .eq("visibility", "public")
    .maybeSingle();
  if (profileError) throw profileError;
  if (!visibleProfile) return null;

  const { data, error } = await client.rpc("get_public_share_passport", { p_username: username });
  if (error) throw error;
  const passport = camelize(data) as TravellerPassportData | null;
  if (!passport || passport.profile.visibility !== "public" || passport.profile.username !== username) return null;

  const score = calculateTravellerScore(passport);
  return {
    profile: {
      username: passport.profile.username,
      displayName: passport.profile.displayName,
      homeCountryCode: passport.profile.homeCountryCode,
      avatarUrl: googleAvatarUrl(passport.profile.avatarUrl),
    },
    score: {
      travellerClass: score.travellerClass,
      tier: score.tier,
      total: score.total,
      visitedCount: score.visitedCount,
      continentsCount: score.continentsCount,
      stampedCountriesCount: score.stampedCountriesCount,
      totalFlightKm: score.totalFlightKm,
    },
    visitedCountryCodes: [...new Set(passport.visitedCountries
      .filter((country) => country.status === "visited")
      .map((country) => country.countryCode.toUpperCase()))],
  };
}
