import type { SupabaseClient } from "@supabase/supabase-js";
import { DEMO_PROFILES } from "@/lib/demo-data";
import type { TravellerPassportData } from "@/lib/types";
import { loadOwnedPassport } from "./passports";

export const STORAGE_KEY = "tm_user_passports_v1";
export const ACTIVE_USER_KEY = "tm_active_username_v1";

function readLocalPassport(openStorage: () => Pick<Storage, "getItem">): TravellerPassportData | null {
  try {
    const storage = openStorage();
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw) as Record<string, TravellerPassportData>;
    const handles = Object.keys(saved).filter((handle) =>
      !Object.hasOwn(DEMO_PROFILES, handle) && saved[handle]?.profile?.username === handle,
    );
    const active = storage.getItem(ACTIVE_USER_KEY);
    const handle = active && handles.includes(active) ? active : handles.length === 1 ? handles[0] : null;
    return handle ? saved[handle] : null;
  } catch {
    return null;
  }
}

export async function loadPassportSetup(
  client: SupabaseClient,
  userId: string,
  openStorage: () => Pick<Storage, "getItem">,
  isCurrent: () => boolean,
) {
  const existing = await loadOwnedPassport(client, userId);
  return { existing, local: existing || !isCurrent() ? null : readLocalPassport(openStorage) };
}

export function prepareLocalPassport(source: TravellerPassportData, userId: string): TravellerPassportData {
  return {
    ...source,
    profile: { ...source.profile, id: userId, visibility: "private" },
    stamps: source.stamps.map((stamp) => ({ ...stamp, id: crypto.randomUUID(), inkVerified: false })),
    memories: source.memories.map((memory) => ({ ...memory, id: crypto.randomUUID() })),
    legs: source.legs.map((leg) => ({ ...leg, id: crypto.randomUUID(), journeyId: undefined })),
    landBorders: source.landBorders.map((border) => ({ ...border, id: crypto.randomUUID() })),
  };
}
