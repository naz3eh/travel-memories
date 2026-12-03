import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEMO_SAM_DATA } from "@/lib/demo-data";
import type { TravellerPassportData } from "@/lib/types";
import {
  ACTIVE_USER_KEY, isAccountPassportHandle, loadPassportSetup, prepareLocalPassport, STORAGE_KEY,
} from "./local-passport";
import { loadOwnedPassport, savePassportChanges } from "./passports";

vi.mock("./passports", () => ({
  loadOwnedPassport: vi.fn(),
  savePassportChanges: vi.fn(),
}));

const userId = crypto.randomUUID();
const client = {} as SupabaseClient;
const current = () => true;
const local: TravellerPassportData = {
  profile: { ...DEMO_SAM_DATA.profile, username: "local_traveller", id: "user-local_traveller", isDemo: undefined },
  visitedCountries: [{ countryCode: "JP", status: "visited" }],
  stamps: [{
    id: "local-stamp", kind: "real", countryCode: "JP", direction: "entry", portOfEntry: "NRT",
    redactedImageUrl: "data:image/png;base64,Y29weQ==",
  }],
  memories: [], legs: [], landBorders: [],
};

beforeEach(() => {
  vi.resetAllMocks();
});

describe("local passport import", () => {
  it("offers the active local passport without importing it or touching the local copy", async () => {
    const raw = JSON.stringify({ demo: DEMO_SAM_DATA, local_traveller: local });
    const storage = {
      getItem: vi.fn((key) => key === STORAGE_KEY ? raw : key === ACTIVE_USER_KEY ? "local_traveller" : null),
      setItem: vi.fn(),
      removeItem: vi.fn(),
    };
    vi.mocked(loadOwnedPassport).mockResolvedValueOnce(null);
    await expect(loadPassportSetup(client, userId, () => storage, current)).resolves.toEqual({
      existing: null, local,
    });
    expect(savePassportChanges).not.toHaveBeenCalled();
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(storage.removeItem).not.toHaveBeenCalled();
  });

  it("prepares a private account copy with fresh IDs without mutating the source", () => {
    expect(prepareLocalPassport(local, userId, local.profile.username)).toEqual(expect.objectContaining({
      profile: expect.objectContaining({ id: userId, username: "local_traveller", visibility: "private" }),
      stamps: [expect.objectContaining({
        id: expect.stringMatching(/^[\da-f-]{36}$/), redactedImageUrl: local.stamps[0].redactedImageUrl,
      })],
    }));
    expect(local.profile.id).toBe("user-local_traveller");
    expect(local.stamps[0].id).toBe("local-stamp");
  });

  it.each([".name", "name.", "bad-handle", "Uppercase", "handle with spaces", "name\n", "a".repeat(31), "demo"])(
    "rejects an unusable handle (%j) and accepts a replacement without changing the local passport",
    (handle) => {
      const legacy = { ...local, profile: { ...local.profile, username: handle } };
      expect(isAccountPassportHandle(handle)).toBe(false);
      expect(() => prepareLocalPassport(legacy, userId, handle)).toThrow("Choose a valid account passport handle.");
      expect(prepareLocalPassport(legacy, userId, "new_handle_2").profile.username).toBe("new_handle_2");
      expect(legacy.profile.username).toBe(handle);
    },
  );

  it("never reads browser data if the account has a passport or the auth transition is stale", async () => {
    const storage = vi.fn(() => ({ getItem: () => null }));
    vi.mocked(loadOwnedPassport).mockResolvedValueOnce(local).mockResolvedValueOnce(null);
    await expect(loadPassportSetup(client, userId, storage, current)).resolves.toEqual({ existing: local, local: null });
    await expect(loadPassportSetup(client, userId, storage, () => false)).resolves.toEqual({ existing: null, local: null });
    expect(storage).not.toHaveBeenCalled();
    expect(savePassportChanges).not.toHaveBeenCalled();
  });

  it("does not import modified demos or guess which local passport to import", async () => {
    vi.mocked(loadOwnedPassport).mockResolvedValue(null);
    const second = { ...local, profile: { ...local.profile, username: "second" } };
    const storage = (passports: Record<string, TravellerPassportData>) => () => ({
      getItem: (key: string) => key === STORAGE_KEY ? JSON.stringify(passports) : null,
    });
    await expect(loadPassportSetup(client, userId, storage({ demo: DEMO_SAM_DATA }), current)).resolves.toEqual({ existing: null, local: null });
    await expect(loadPassportSetup(client, userId, storage({ local_traveller: local, second }), current)).resolves.toEqual({ existing: null, local: null });
    expect(savePassportChanges).not.toHaveBeenCalled();
  });
});
