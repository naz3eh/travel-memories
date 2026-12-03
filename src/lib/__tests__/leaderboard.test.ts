import { describe, expect, it } from "vitest";
import { DEMO_LEADERBOARD, DEMO_PROFILES } from "../demo-data";
import { leaderboardPercentiles, passportLeaderboardEntry, rankLeaderboard } from "../leaderboard";
import { calculateTravellerScore } from "../scoring";
import { COUNTRIES } from "../countries";

describe("rankLeaderboard", () => {
  it.each(["constructor", "__proto__"])("ranks a valid %s handle without mistaking the object prototype for a passport", username => {
    const entry = { ...DEMO_LEADERBOARD.Global[0], username };
    expect(rankLeaderboard([entry], {}, "all")[0]).toMatchObject({ username, score: entry.scoreAllTime });
    const data = { ...DEMO_PROFILES.demo, profile: { ...DEMO_PROFILES.demo.profile,
      username, isDemo: false, leaderboardConsentVersion: 1, displayName: "Actual owner" } };
    expect(rankLeaderboard([entry], { [username]: data }, "all")[0]).toMatchObject({
      username, displayName: "Actual owner", score: calculateTravellerScore(data).total,
    });
  });
  it("uses the live score for profiles in the store so it matches compare and share cards", () => {
    const ranked = rankLeaderboard(DEMO_LEADERBOARD.Global, DEMO_PROFILES, "all");
    const sam = ranked.find((e) => e.username === "demo")!;
    const maya = ranked.find((e) => e.username === "maya")!;
    expect(sam.score).toBe(calculateTravellerScore(DEMO_PROFILES.demo).total);
    expect(maya.score).toBe(calculateTravellerScore(DEMO_PROFILES.maya).total);
    expect(sam.className).toBe("The Ink Collector");
  });

  it("sorts by score and marks the active user", () => {
    const ranked = rankLeaderboard(DEMO_LEADERBOARD.Following, DEMO_PROFILES, "year", "maya");
    const scores = ranked.map((e) => e.score);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
    expect(ranked.filter((e) => e.isCurrentUser).map((e) => e.username)).toEqual(["maya"]);
  });

  it("leaves private passports off the board", () => {
    const maya = { ...DEMO_PROFILES.maya, profile: { ...DEMO_PROFILES.maya.profile, visibility: "private" as const } };
    const ranked = rankLeaderboard(DEMO_LEADERBOARD.Global, { ...DEMO_PROFILES, maya }, "all");
    expect(ranked.map((e) => e.username)).not.toContain("maya");
  });

  it.each(COUNTRIES)("keeps a real user's selected home country, flag and live score: $code", country => {
    const data = { ...DEMO_PROFILES.demo, profile: {
      ...DEMO_PROFILES.demo.profile, isDemo: false, leaderboardConsentVersion: 1, username: "qa_person", displayName: "QA Person", homeCountryCode: country.code,
    } };
    const entry = rankLeaderboard([], { qa_person: data }, "all", "qa_person")[0];
    expect(entry).toMatchObject({ username: "qa_person", displayName: "QA Person", homeCountryCode: country.code,
      flag: country.flag, score: calculateTravellerScore(data).total, isCurrentUser: true });
  });

  it.each(["private", "unlisted", "opt-out"])("does not enumerate an ineligible real profile: %s", mode => {
    const data = { ...DEMO_PROFILES.demo, profile: { ...DEMO_PROFILES.demo.profile, isDemo: false, username: "qa_person",
      visibility: mode === "private" ? "private" as const : mode === "unlisted" ? "unlisted" as const : "public" as const,
      leaderboardOptIn: mode !== "opt-out" } };
    expect(rankLeaderboard([], { qa_person: data }, "all")).toEqual([]);
  });

  it("does not reveal hidden travel through public scores", () => {
    const visible = { ...DEMO_PROFILES.demo, visitedCountries: [], stamps: [], memories: [], legs: [], landBorders: [] };
    const hidden = { ...visible, visitedCountries: [{ countryCode: "JP", status: "visited" as const, isHidden: true }] };
    expect(passportLeaderboardEntry(hidden)).toEqual(passportLeaderboardEntry(visible));
  });

  it("does not treat the legacy default-true flag as consent", () => {
    const data = { ...DEMO_PROFILES.demo, profile: { ...DEMO_PROFILES.demo.profile, isDemo: false, username: "legacy", leaderboardOptIn: true } };
    expect(rankLeaderboard([], { legacy: data }, "all")).toEqual([]);
    const confirmed = { ...data, profile: { ...data.profile, leaderboardConsentVersion: 1 } };
    expect(rankLeaderboard([], { legacy: confirmed }, "all")).toHaveLength(1);
  });

  it("uses a user's current metadata instead of stale backend country and name", () => {
    const current = { ...DEMO_PROFILES.demo, profile: { ...DEMO_PROFILES.demo.profile, homeCountryCode: "GB", displayName: "New Name" } };
    const entry = rankLeaderboard(DEMO_LEADERBOARD.Global, { ...DEMO_PROFILES, demo: current }, "all").find(row => row.username === "demo");
    expect(entry).toMatchObject({ displayName: "New Name", homeCountryCode: "GB", flag: "🇬🇧" });
  });

  it("scores this year from travel dates instead of fixture totals", () => {
    const year = new Date().getFullYear();
    const base = { ...DEMO_PROFILES.demo, visitedCountries: [{ countryCode: "JP", status: "visited" as const, visitYear: year - 1 }],
      stamps: [], memories: [], legs: [], landBorders: [] };
    expect(passportLeaderboardEntry(base).scoreThisYear).toBe(0);
    expect(passportLeaderboardEntry({ ...base, visitedCountries: [{ ...base.visitedCountries[0], visitYear: year }] }).scoreThisYear).toBeGreaterThan(0);
  });

  it("calculates country/global percentiles and cohort sizes including the current snapshot", () => {
    const row = passportLeaderboardEntry(DEMO_PROFILES.demo);
    const cohort = Array.from({ length: 100 }, (_, index) => ({
      ...row,
      username: index === 99 ? "self" : `peer-${index}`,
      homeCountryCode: "IN",
      scoreAllTime: index < 40 ? 200 : index < 50 ? 100 : 0,
    }));
    expect(leaderboardPercentiles(cohort, "self", "IN", 100)).toEqual({
      homePct: 41, worldPct: 41, homeCohortSize: 100, worldCohortSize: 100,
    });
    expect(leaderboardPercentiles([], "self", "IN", 100)).toEqual({
      homePct: 100, worldPct: 100, homeCohortSize: 0, worldCohortSize: 0,
    });
  });

  it("does not count an unlisted candidate as an eligible cohort member", () => {
    const row = passportLeaderboardEntry(DEMO_PROFILES.demo);
    const eligible = Array.from({ length: 99 }, (_, index) => ({
      ...row,
      username: `peer-${index}`,
      homeCountryCode: "IN",
      scoreAllTime: 0,
    }));
    expect(leaderboardPercentiles(eligible, "unlisted", "IN", 100)).toEqual({
      homePct: 1, worldPct: 1, homeCohortSize: 99, worldCohortSize: 99,
    });
  });

  it("keeps a current-year return stamp eligible for ink even when the first visit was earlier", () => {
    const year = new Date().getFullYear();
    const currentStamp = { id: "return-trip", countryCode: "JP", kind: "real" as const,
      direction: "entry" as const, portOfEntry: "NRT", yearOnly: year, redactedImageUrl: "/reviewed-stamp.png" };
    const data = { ...DEMO_PROFILES.demo, visitedCountries: [{ countryCode: "JP", status: "visited" as const, visitYear: year - 5 }],
      stamps: [currentStamp, { ...currentStamp, id: "old-ink", countryCode: "FR", yearOnly: year - 1 }], memories: [], legs: [], landBorders: [] };
    const annual = calculateTravellerScore({ ...data, stamps: [currentStamp] });
    expect(annual.inkPoints).toBeGreaterThan(0);
    expect(passportLeaderboardEntry(data).scoreThisYear).toBe(annual.total);
  });

  it("keeps hidden-date public totals equal to visible owner travel without publishing exact dates", () => {
    const year = new Date().getFullYear();
    const memory = { id: "first", serialNumber: 1, title: "A day in Japan", placeName: "Tokyo", countryCode: "JP", visitedDate: `${year}-03-01`, note: "" };
    const data = { ...DEMO_PROFILES.demo, visitedCountries: [{ countryCode: "JP", status: "visited" as const, visitYear: year }], stamps: [], legs: [],
      memories: [memory, { ...memory, id: "second", serialNumber: 2 },
        { ...memory, id: "older", serialNumber: 3, visitedDate: `${year - 1}-03-01` },
        { ...memory, id: "undated", serialNumber: 4, visitedDate: undefined }],
      landBorders: [{ id: "border", countryA: "IN", countryB: "NP", crossedDate: `${year}-03-01` }] };
    const masked = { ...data, memories: data.memories.map(item => ({ ...item, visitedDate: undefined })),
      landBorders: data.landBorders.map(item => ({ ...item, crossedDate: undefined })),
      scoreContext: { countedMemories: 3, memoryYears: { first: year, second: year, older: year - 1 },
        memoryDaysByYear: { [year]: 1, [year - 1]: 1 }, borderYears: { border: year } } };
    expect(passportLeaderboardEntry(masked)).toEqual(passportLeaderboardEntry(data));
    expect(calculateTravellerScore(masked).memoriesPoints).toBe(6);
    expect(JSON.stringify(masked)).not.toContain(`${year}-03-01`);
  });
});
