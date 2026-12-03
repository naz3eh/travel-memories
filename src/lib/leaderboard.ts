import type { LeaderboardEntry } from "./demo-data";
import { calculateTravellerScore } from "./scoring";
import { getCountryByCode } from "./countries";
import type { TravellerPassportData } from "./types";
import type { ShareCardPercentiles } from "./share-card";
import { googleAvatarUrl } from "./avatar";

export type LeaderboardTimeframe = "all" | "year";

export function passportLeaderboardEntry(raw: TravellerPassportData): LeaderboardEntry {
  const data = {
    ...raw,
    visitedCountries: raw.visitedCountries.filter(item => !item.isHidden),
    stamps: raw.stamps.filter(item => !item.isHidden),
    memories: raw.memories.filter(item => !item.isHidden),
    legs: raw.legs.filter(item => !item.isHidden),
    landBorders: raw.landBorders.filter(item => !item.isHidden),
  };
  const score = calculateTravellerScore(data);
  const year = new Date().getFullYear();
  const inYear = (date?: string) => date?.startsWith(String(year)) ?? false;
  const annualStamps = data.stamps.filter(item => item.yearOnly === year || inYear(item.stampedDate));
  const annualStampedCountries = new Set(annualStamps.map(item => item.countryCode.toUpperCase()));
  const annual = calculateTravellerScore({
    ...data,
    scoreContext: data.scoreContext ? { ...data.scoreContext, countedMemories: data.scoreContext.memoryDaysByYear[year] ?? 0 } : undefined,
    visitedCountries: data.visitedCountries.filter(item => item.visitYear === year || annualStampedCountries.has(item.countryCode.toUpperCase())),
    stamps: annualStamps,
    memories: data.memories.filter(item => inYear(item.visitedDate) || data.scoreContext?.memoryYears[item.id] === year),
    legs: data.legs.filter(item => inYear(item.departureDate)),
    landBorders: data.landBorders.filter(item => inYear(item.crossedDate) || data.scoreContext?.borderYears[item.id] === year),
  });
  return {
    profileId: data.profile.id,
    username: data.profile.username, displayName: data.profile.displayName,
    homeCountryCode: data.profile.homeCountryCode,
    flag: getCountryByCode(data.profile.homeCountryCode)?.flag ?? "",
    scoreAllTime: score.total, scoreThisYear: annual.total, countries: score.visitedCount,
    tier: score.tier, classId: score.travellerClass.id, className: score.travellerClass.name,
    mascotAsset: score.travellerClass.mascotAsset,
    avatarUrl: googleAvatarUrl(raw.profile.avatarUrl),
  };
}

export function leaderboardPercentiles(entries: LeaderboardEntry[], username: string, home: string, points: number): ShareCardPercentiles {
  const others = entries.filter(entry => entry.username !== username);
  const percentile = (cohort: LeaderboardEntry[]) => Math.ceil(
    (1 + cohort.filter(entry => entry.scoreAllTime > points).length) * 100 / (cohort.length + 1),
  );
  const homeCohort = others.filter(entry => entry.homeCountryCode === home);
  return {
    homePct: percentile(homeCohort),
    worldPct: percentile(others),
    homeCohortSize: entries.filter(entry => entry.homeCountryCode === home).length,
    worldCohortSize: entries.length,
  };
}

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
  const profilesByUsername = new Map(Object.entries(profiles));
  const combined = new Map(entries.map(entry => [entry.username, entry]));
  for (const data of Object.values(profiles)) {
    if (!data.profile.isDemo && data.profile.visibility === "public" && data.profile.leaderboardOptIn && data.profile.leaderboardConsentVersion === 1) {
      combined.set(data.profile.username, passportLeaderboardEntry(data));
    }
  }
  return [...combined.values()]
    .filter((entry) => {
      const profile = profilesByUsername.get(entry.username)?.profile;
      return !profile || (profile.visibility === "public" && profile.leaderboardOptIn &&
        (profile.isDemo || profile.leaderboardConsentVersion === 1));
    })
    .map((entry) => {
      const data = profilesByUsername.get(entry.username);
      const merged = data ? { ...entry, ...passportLeaderboardEntry(data) } : entry;
      return {
        ...merged,
        isCurrentUser: activeUsername ? entry.username === activeUsername : entry.isCurrentUser,
        score: timeframe === "all" ? merged.scoreAllTime : merged.scoreThisYear,
      };
    })
    .sort((a, b) => b.score - a.score || a.username.localeCompare(b.username));
}
