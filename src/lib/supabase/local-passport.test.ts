import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEMO_SAM_DATA } from "@/lib/demo-data";
import type { TravellerPassportData } from "@/lib/types";
import { ACTIVE_USER_KEY, loadOrImportOwnedPassport, STORAGE_KEY } from "./local-passport";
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
  it("imports the active local passport into a new private account with fresh IDs without touching the local copy", async () => {
    const raw = JSON.stringify({ demo: DEMO_SAM_DATA, local_traveller: local });
    const storage = {
      getItem: vi.fn((key) => key === STORAGE_KEY ? raw : key === ACTIVE_USER_KEY ? "local_traveller" : null),
      setItem: vi.fn(),
      removeItem: vi.fn(),
    };
    const hydrated = { ...local, profile: { ...local.profile, id: userId } };
    vi.mocked(loadOwnedPassport).mockResolvedValueOnce(null).mockResolvedValueOnce(hydrated);
    await expect(loadOrImportOwnedPassport(client, userId, () => storage, current)).resolves.toBe(hydrated);
    expect(savePassportChanges).toHaveBeenCalledWith(client, userId, undefined, expect.objectContaining({
      profile: expect.objectContaining({ id: userId, username: "local_traveller", visibility: "private" }),
      stamps: [expect.objectContaining({
        id: expect.stringMatching(/^[\da-f-]{36}$/), redactedImageUrl: local.stamps[0].redactedImageUrl,
      })],
    }));
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(storage.removeItem).not.toHaveBeenCalled();
  });

  it("never reads browser data if the account has a passport or the auth transition is stale", async () => {
    const storage = vi.fn(() => ({ getItem: () => null }));
    vi.mocked(loadOwnedPassport).mockResolvedValueOnce(local).mockResolvedValueOnce(null);
    await expect(loadOrImportOwnedPassport(client, userId, storage, current)).resolves.toBe(local);
    await expect(loadOrImportOwnedPassport(client, userId, storage, () => false)).resolves.toBeNull();
    expect(storage).not.toHaveBeenCalled();
    expect(savePassportChanges).not.toHaveBeenCalled();
  });

  it("does not import modified demos or guess which local passport to import", async () => {
    vi.mocked(loadOwnedPassport).mockResolvedValue(null);
    const second = { ...local, profile: { ...local.profile, username: "second" } };
    const storage = (passports: Record<string, TravellerPassportData>) => () => ({
      getItem: (key: string) => key === STORAGE_KEY ? JSON.stringify(passports) : null,
    });
    await expect(loadOrImportOwnedPassport(client, userId, storage({ demo: DEMO_SAM_DATA }), current)).resolves.toBeNull();
    await expect(loadOrImportOwnedPassport(client, userId, storage({ local_traveller: local, second }), current)).resolves.toBeNull();
    expect(savePassportChanges).not.toHaveBeenCalled();
  });
});
