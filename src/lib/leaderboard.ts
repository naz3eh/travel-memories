import type { LeaderboardEntry } from "./demo-data";
import { calculateTravellerScore } from "./scoring";
import type { TravellerPassportData } from "./types";

export type LeaderboardTimeframe = "all" | "year";

/**
 * Profiles that exist in the passport store are scored live, so a traveller's
 * leaderboard score matches their profile, compare page and share card.
 */
export function rankLeaderboard(
  entries: LeaderboardEntry[],
  profiles: Record<string, TravellerPassportData>,
  timeframe: LeaderboardTimeframe,
  activeUsername?: string | null,
): (LeaderboardEntry & { score: number })[] {
  return entries
    .filter((entry) => profiles[entry.username]?.profile.visibility !== "private")
    .map((entry) => {
      const data = profiles[entry.username];
      const live = data ? calculateTravellerScore(data) : null;
      const merged: LeaderboardEntry = live
        ? {
            ...entry,
            scoreAllTime: live.total,
            tier: live.tier,
            classId: live.travellerClass.id,
            className: live.travellerClass.name,
            mascotAsset: live.travellerClass.mascotAsset,
            countries: live.visitedCount,
          }
        : entry;
      return {
        ...merged,
        isCurrentUser: activeUsername ? entry.username === activeUsername : entry.isCurrentUser,
        score: timeframe === "all" ? merged.scoreAllTime : merged.scoreThisYear,
      };
    })
    .sort((a, b) => b.score - a.score);
}
