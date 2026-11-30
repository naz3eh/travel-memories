import { describe, expect, it } from "vitest";
import { DEMO_LEADERBOARD, DEMO_PROFILES } from "../demo-data";
import { rankLeaderboard } from "../leaderboard";
import { calculateTravellerScore } from "../scoring";

describe("rankLeaderboard", () => {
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
});
