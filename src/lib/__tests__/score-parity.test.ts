import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEMO_PROFILES } from "../demo-data";
import { passportLeaderboardEntry } from "../leaderboard";
import { toPublicPassport } from "../public-passport";
import { calculateTravellerScore } from "../scoring";
import { makeCardSnapshot } from "../share-card";
import type { Memory, TravellerPassportData } from "../types";

const { rpc, client } = vi.hoisted(() => ({ rpc: vi.fn(), client: vi.fn() }));
vi.mock("@supabase/supabase-js", () => ({ createClient: client }));

const year = new Date().getFullYear();
const memory = (index: number, countryCode: string, visitedDate?: string, isHidden = false): Memory => ({
  id: `00000000-0000-0000-0000-${String(index).padStart(12, "0")}`, serialNumber: index, title: `Memory ${index}`,
  placeName: "Somewhere", countryCode, visitedDate, note: "private note", isHidden,
});
const owner: TravellerPassportData = {
  profile: { ...DEMO_PROFILES.demo.profile, id: "owner-uuid", username: "keeper", isDemo: false, hideExactDates: true },
  visitedCountries: [
    { countryCode: "JP", status: "visited", visitYear: year },
    { countryCode: "FR", status: "visited", visitYear: year - 1 },
  ],
  stamps: [], legs: [],
  landBorders: [{ id: "border-1", countryA: "FR", countryB: "ES", crossedDate: `${year}-05-02` }],
  memories: [
    ...Array.from({ length: 14 }, (_, i) => memory(i + 1, "JP", `${year}-03-${String(i + 1).padStart(2, "0")}`)),
    memory(15, "JP", `${year}-03-01`), // same country and day as memory 1
    ...Array.from({ length: 8 }, (_, i) => memory(i + 16, "FR", `${year - 1}-07-${String(i + 1).padStart(2, "0")}`)),
    memory(24, "FR"), memory(25, "JP"), // undated
  ],
};
// Hidden rows are owner-only by design, so they are checked for leaks, not parity.
const withHidden: TravellerPassportData = { ...owner,
  visitedCountries: [...owner.visitedCountries, { countryCode: "PE", status: "visited", visitYear: year, isHidden: true }],
  memories: [...owner.memories, memory(26, "PE", `${year}-01-01`, true)],
};

/** Mirrors get_public_passport in 0015: no owner id, no hidden rows, count-only memory stubs. */
function publicPayload(data: TravellerPassportData) {
  const memories = data.memories.filter(item => !item.isHidden).sort((a, b) => a.id.localeCompare(b.id));
  const dated = memories.filter(item => item.visitedDate);
  const daysByYear: Record<number, Set<string>> = {};
  for (const item of dated) {
    (daysByYear[Number(item.visitedDate!.slice(0, 4))] ??= new Set()).add(`${item.countryCode}:${item.visitedDate}`);
  }
  const p = data.profile;
  return {
    profile: { username: p.username, display_name: p.displayName, home_country_code: p.homeCountryCode, bio: p.bio,
      cover_color: p.coverColor, visibility: p.visibility, count_territories: p.countTerritories,
      hide_exact_dates: p.hideExactDates, preferred_album_view: p.preferredAlbumView },
    visitedCountries: data.visitedCountries.filter(item => !item.isHidden)
      .map(item => ({ country_code: item.countryCode, status: item.status, visit_year: item.visitYear })),
    stamps: [], legs: [],
    landBorders: data.landBorders.filter(item => !item.isHidden).map(item => ({ id: item.id, country_a: item.countryA,
      country_b: item.countryB, crossed_date: p.hideExactDates ? null : item.crossedDate })),
    memories: memories.map((item, index) => ({ id: String(index + 1), country_code: item.countryCode })),
    scoreContext: {
      countedMemories: new Set(memories.map(item => `${item.countryCode}:${item.visitedDate ?? item.id}`)).size,
      memoryYears: Object.fromEntries(memories.flatMap((item, index) =>
        item.visitedDate ? [[String(index + 1), Number(item.visitedDate.slice(0, 4))]] : [])),
      memoryDaysByYear: Object.fromEntries(Object.entries(daysByYear).map(([key, days]) => [key, days.size])),
      borderYears: Object.fromEntries(data.landBorders.filter(item => !item.isHidden && item.crossedDate)
        .map(item => [item.id, Number(item.crossedDate!.slice(0, 4))])),
    },
  };
}

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://qa.example.invalid");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "test-only-anonymous-key");
  rpc.mockReset(); client.mockReset(); client.mockReturnValue({ rpc });
});
afterEach(() => vi.unstubAllEnvs());

describe("score parity for a profile with memories", () => {
  it("matches across owner view, public profile page, leaderboard row and share card", async () => {
    const ownerScore = calculateTravellerScore(owner);
    expect(ownerScore.travellerClass.id).toBe("memory-keeper");
    expect(ownerScore.memoriesPoints).toBeGreaterThan(0);

    const page = toPublicPassport(publicPayload(owner), "https://qa.example.invalid")!;
    const pageScore = calculateTravellerScore(page);

    rpc.mockResolvedValueOnce({ data: [publicPayload(owner)], error: null });
    const { loadPublicLeaderboardEntries } = await import("../public-leaderboard");
    const [row] = await loadPublicLeaderboardEntries();

    const card = makeCardSnapshot(owner.profile, ownerScore);

    for (const score of [pageScore.total, row.scoreAllTime, card.points]) expect(score).toBe(ownerScore.total);
    for (const id of [pageScore.travellerClass.id, row.classId, card.classId]) expect(id).toBe(ownerScore.travellerClass.id);
    expect(row.scoreThisYear).toBe(passportLeaderboardEntry(owner).scoreThisYear);
  });

  it("publishes memories only as numbered country stubs", () => {
    const payload = JSON.stringify(publicPayload(withHidden));
    for (const leak of ["owner-uuid", "private note", "Memory 1", "00000000-0000", `${year}-03-01`, "PE"]) {
      expect(payload).not.toContain(leak);
    }
  });
});
