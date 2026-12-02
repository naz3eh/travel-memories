import { createClient } from "@supabase/supabase-js";
import demos from "./demo-passports.json";
import { calculateTravellerScore } from "./scoring";
import { isPassportHandle, makeCardSnapshot, type CardSnapshot } from "./share-card";
import { getSupabaseConfiguration } from "./supabase/environment";
import type { TravellerPassportData } from "./types";
import { resolveAnonymousPassportHandle } from "./anonymous-passport-handle";

export type CanonicalShareCard = {
  card: CardSnapshot;
  revisionPointer: string | null;
  dataVersion: string | undefined;
};

function camelize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(camelize);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [
    key.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase()), camelize(item),
  ]));
}

/** Anonymous database facts only; never accept stats in a URL or owner-supplied payload. */
export async function loadCanonicalShareCard(username: string): Promise<CanonicalShareCard | null> {
  const handle = await resolveAnonymousPassportHandle(username.toLowerCase());
  if (!isPassportHandle(handle)) return null;
  const demosByHandle = demos as unknown as Record<string, TravellerPassportData>;
  if (Object.hasOwn(demosByHandle, handle)) {
    const passport = demosByHandle[handle];
    return { card: makeCardSnapshot(passport.profile, calculateTravellerScore(passport)), revisionPointer: null, dataVersion: undefined };
  }

  const configuration = getSupabaseConfiguration();
  if (!configuration) return null;
  const client = createClient(configuration.url, configuration.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
  });
  const { data, error } = await client.rpc("get_public_share_passport", { p_username: handle });
  if (error) throw error;
  if (!data) return null;
  const passport = camelize(data) as TravellerPassportData;
  if (passport.profile.visibility === "private" || passport.profile.username !== handle) return null;
  return {
    card: makeCardSnapshot(passport.profile, calculateTravellerScore(passport)),
    revisionPointer: passport.profile.shareCardRevision ?? null,
    dataVersion: passport.profile.shareCardDataVersion,
  };
}
