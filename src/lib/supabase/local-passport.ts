import type { SupabaseClient } from "@supabase/supabase-js";
import { isMemoryIdVersion7 } from "@/lib/memory-identity";
import demoProfiles from "@/lib/demo-passports.json";
import type { TravellerPassportData } from "@/lib/types";
import { loadOwnedPassport } from "./passports";
import { ACCOUNT_HANDLE_PATTERN } from "@/lib/passport-handle";

export const STORAGE_KEY = "tm_user_passports_v1";
export const ACTIVE_USER_KEY = "tm_active_username_v1";
export { ACCOUNT_HANDLE_PATTERN } from "@/lib/passport-handle";
const accountHandle = new RegExp(`^${ACCOUNT_HANDLE_PATTERN}$`);

export function isAccountPassportHandle(handle: string): boolean {
  return accountHandle.test(handle) && !Object.hasOwn(demoProfiles, handle);
}

function readLocalPassport(openStorage: () => Pick<Storage, "getItem">): TravellerPassportData | null {
  try {
    const storage = openStorage();
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw) as Record<string, TravellerPassportData>;
    const handles = Object.keys(saved).filter((handle) =>
      !Object.hasOwn(demoProfiles, handle) && saved[handle]?.profile?.username === handle,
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

export function prepareLocalPassport(source: TravellerPassportData, userId: string, handle: string): TravellerPassportData {
  if (!isAccountPassportHandle(handle)) throw new Error("Choose a valid account passport handle.");
  return {
    ...source,
    profile: { ...source.profile, id: userId, username: handle, visibility: "private" },
    stamps: source.stamps.map((stamp) => ({ ...stamp, id: crypto.randomUUID(), inkVerified: false })),
    memories: source.memories.map((memory) => ({
      ...memory,
      id: isMemoryIdVersion7(memory.id) ? memory.id : crypto.randomUUID(),
    })),
    legs: source.legs.map((leg) => ({ ...leg, id: crypto.randomUUID(), journeyId: undefined })),
    landBorders: source.landBorders.map((border) => ({ ...border, id: crypto.randomUUID() })),
  };
}
