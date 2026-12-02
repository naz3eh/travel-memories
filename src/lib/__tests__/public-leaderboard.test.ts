import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEMO_PROFILES } from "../demo-data";

const { rpc, client } = vi.hoisted(() => ({ rpc: vi.fn(), client: vi.fn() }));
vi.mock("@supabase/supabase-js", () => ({ createClient: client }));

const snake = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(snake);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [
    key.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`), snake(item),
  ]));
};
const row = (username: string) => ({
  ...DEMO_PROFILES.demo,
  profile: { ...DEMO_PROFILES.demo.profile, username, isDemo: false, leaderboardConsentVersion: 1 },
});
// RPC container names are camelCase while its database rows use snake_case.
const payload = (data: ReturnType<typeof row>) => Object.fromEntries(Object.entries(data).map(([key, value]) => [key, snake(value)]));

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://qa.example.invalid");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "test-only-anonymous-key");
  rpc.mockReset(); client.mockReset(); client.mockReturnValue({ rpc });
});
afterEach(() => vi.unstubAllEnvs());

describe("anonymous leaderboard source (reloaded when ISR is invalidated)", () => {
  it("paginates beyond the first database page and never reads an owner's session", async () => {
    rpc.mockResolvedValueOnce({ data: Array.from({ length: 250 }, (_, index) => payload(row(`person${index}`))), error: null })
      .mockResolvedValueOnce({ data: [payload(row("last_person"))], error: null });
    const { loadPublicLeaderboardEntries: publicLeaderboardEntries } = await import("../public-leaderboard");
    const entries = await publicLeaderboardEntries();
    expect(entries).toHaveLength(251);
    expect(entries.at(-1)).toMatchObject({ username: "last_person", homeCountryCode: "IN", flag: "🇮🇳" });
    expect(rpc.mock.calls).toEqual([["list_leaderboard_passports", { page_offset: 0 }], ["list_leaderboard_passports", { page_offset: 250 }]]);
    expect(client).toHaveBeenCalledWith("https://qa.example.invalid", "test-only-anonymous-key", {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: expect.any(Function) },
    });
    expect(client).toHaveBeenCalledTimes(1);
  });

  it("rechecks visibility on every call after a public owner withdraws", async () => {
    rpc.mockResolvedValueOnce({ data: [payload(row("withdrawn"))], error: null })
      .mockResolvedValueOnce({ data: [], error: null });
    const { loadPublicLeaderboardEntries: publicLeaderboardEntries } = await import("../public-leaderboard");
    expect((await publicLeaderboardEntries()).map(entry => entry.username)).toEqual(["withdrawn"]);
    expect(await publicLeaderboardEntries()).toEqual([]);
    expect(rpc).toHaveBeenCalledTimes(2);
  });

  it("also excludes private, unlisted and opted-out data at the serialization boundary", async () => {
    const privateRow = row("private_person"); privateRow.profile.visibility = "private";
    const unlistedRow = row("unlisted_person"); unlistedRow.profile.visibility = "unlisted";
    const optedOutRow = row("opted_out"); optedOutRow.profile.leaderboardOptIn = false;
    const legacyRow = row("legacy"); legacyRow.profile.leaderboardConsentVersion = 0;
    rpc.mockResolvedValue({ data: [row("public_person"), privateRow, unlistedRow, optedOutRow, legacyRow].map(payload), error: null });
    const { loadPublicLeaderboardEntries: publicLeaderboardEntries } = await import("../public-leaderboard");
    expect((await publicLeaderboardEntries()).map(entry => entry.username)).toEqual(["public_person"]);
  });

  it("does not cache a failed cohort as an empty successful ranking", async () => {
    rpc.mockResolvedValueOnce({ data: null, error: new Error("temporary outage") })
      .mockResolvedValueOnce({ data: [payload(row("recovered"))], error: null });
    const { loadPublicLeaderboardEntries: publicLeaderboardEntries } = await import("../public-leaderboard");
    await expect(publicLeaderboardEntries()).rejects.toThrow("temporary outage");
    expect((await publicLeaderboardEntries())[0].username).toBe("recovered");
  });
});
