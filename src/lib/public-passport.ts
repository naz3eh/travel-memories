import { createClient } from "@supabase/supabase-js";
import { unstable_cache } from "next/cache";
import { isPassportHandle } from "./passport-handle";
import { getSupabaseConfiguration } from "./supabase/environment";
import type { TravellerPassportData } from "./types";
import { googleAvatarUrl } from "./avatar";

export const STAMP_PHOTO_BUCKET = "stamps-redacted";
export const PUBLIC_PROFILE_TAG = "public-profiles";

function camelize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(camelize);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [
    key.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase()), camelize(item),
  ]));
}

/** Public bucket URL for a stored stamp path; full URLs and static assets pass through. */
export function publicStampImageUrl(value: unknown, supabaseUrl: string): string | undefined {
  if (typeof value !== "string" || !value) return undefined;
  if (/^(?:https?:|data:|\/)/i.test(value)) return value;
  const path = value.split("/").map(encodeURIComponent).join("/");
  return `${supabaseUrl}/storage/v1/object/public/${STAMP_PHOTO_BUCKET}/${path}`;
}

type PublicPassportRow = Omit<TravellerPassportData, "profile"> & {
  profile: Omit<TravellerPassportData["profile"], "id" | "themeMode" | "leaderboardOptIn">;
};

/** Shape the anonymous RPC payload as a read-only passport. It carries no owner id, and memories only as count-only stubs for scoring. */
export function toPublicPassport(raw: unknown, supabaseUrl: string): TravellerPassportData | null {
  if (!raw || typeof raw !== "object") return null;
  const data = camelize(raw) as PublicPassportRow;
  if (!data.profile?.username) return null;
  return {
    profile: { ...data.profile, id: "", bio: data.profile.bio ?? "", themeMode: "day", leaderboardOptIn: false,
      avatarUrl: googleAvatarUrl(data.profile.avatarUrl) },
    visitedCountries: data.visitedCountries ?? [],
    stamps: (data.stamps ?? []).map((stamp) => ({
      ...stamp, portOfEntry: stamp.portOfEntry ?? "",
      redactedImageUrl: publicStampImageUrl(stamp.redactedImageUrl, supabaseUrl),
    })),
    memories: data.memories ?? [],
    legs: data.legs ?? [],
    landBorders: data.landBorders ?? [],
    scoreContext: data.scoreContext,
  };
}

async function readPublicPassport(username: string): Promise<TravellerPassportData | null> {
  const configuration = getSupabaseConfiguration();
  if (!configuration || !isPassportHandle(username)) return null;
  // Anonymous on purpose: a cached public page must never reflect an owner's session.
  const client = createClient(configuration.url, configuration.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
  });
  const { data, error } = await client.rpc("get_public_passport", { p_username: username.toLowerCase() });
  if (error) throw error;
  return toPublicPassport(data, configuration.url);
}

/** Cached for 10 minutes and refreshed on demand when the owner saves. */
export const loadPublicPassport = unstable_cache(readPublicPassport, ["public-passport-v1"], {
  revalidate: 600, tags: [PUBLIC_PROFILE_TAG],
});
