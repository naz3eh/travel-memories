import { createClient } from "@supabase/supabase-js";
import { unstable_cache } from "next/cache";
import { passportLeaderboardEntry } from "./leaderboard";
import { getSupabaseConfiguration } from "./supabase/environment";
import type { LeaderboardEntry } from "./demo-data";
import type { TravellerPassportData } from "./types";

function camelize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(camelize);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [
    key.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase()), camelize(item),
  ]));
}

// Server-only callers use an anonymous client, not cookies or a service-role key.
// Thus the public-reader RPC cannot include owner-only hidden travel records.
export async function loadPublicLeaderboardEntries(): Promise<LeaderboardEntry[]> {
  const configuration = getSupabaseConfiguration();
  if (!configuration) return [];
    const client = createClient(configuration.url, configuration.anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
    });
    const entries: LeaderboardEntry[] = [];
    for (let offset = 0; ; offset += 250) {
      const { data, error } = await client.rpc("list_leaderboard_passports", { page_offset: offset });
      if (error) throw error;
      const page = data as unknown[];
      for (const row of page) {
        const passport = camelize(row) as TravellerPassportData;
        if (passport.profile.visibility === "public" && passport.profile.leaderboardOptIn && passport.profile.leaderboardConsentVersion === 1) {
          entries.push(passportLeaderboardEntry(passport));
        }
      }
      if (page.length < 250) return entries;
    }
}

export const publicLeaderboardEntries = unstable_cache(loadPublicLeaderboardEntries,
  ["public-leaderboards-v1"], { revalidate: 600, tags: ["public-leaderboards"] });
