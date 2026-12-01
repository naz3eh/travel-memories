import { getCabinTier, TRAVELLER_CLASSES } from "@/lib/scoring";
import type { Profile, ScoreBreakdown } from "@/lib/types";

export const CARD_DIMENSIONS = {
  og: { width: 1200, height: 630 },
  square: { width: 1080, height: 1080 },
  story: { width: 1080, height: 1920 },
};

export type CardFormat = keyof typeof CARD_DIMENSIONS;

type CardSnapshot = {
  username: string;
  name: string;
  classId: string;
  countries: number;
  continents: number;
  stamps: number;
  points: number;
  theme?: "day" | "night";
};

export const PASSPORT_HANDLE_PATTERN = "[a-zA-Z0-9_]{1,24}";
const passportHandle = new RegExp(`^${PASSPORT_HANDLE_PATTERN}$`);
const snapshotHandle = /^[a-zA-Z0-9_]+$/;

export const isPassportHandle = (value: string) => passportHandle.test(value);

export function makeCardSnapshot(profile: Profile, score: ScoreBreakdown, theme?: "day" | "night"): CardSnapshot {
  return {
    username: profile.username,
    name: profile.displayName.trim().slice(0, 40) || profile.username,
    classId: score.travellerClass.id,
    countries: score.visitedCount,
    continents: score.continentsCount,
    stamps: score.stampedCountriesCount,
    points: Math.min(score.total, 999999),
    ...(theme ? {theme} : {}),
  };
}

export function cardSharePath(card: CardSnapshot): string {
  const query = new URLSearchParams({
    name: card.name,
    ...(card.theme ? {theme:card.theme} : {}),
    class: card.classId,
    countries: String(card.countries),
    continents: String(card.continents),
    stamps: String(card.stamps),
    points: String(card.points),
  });
  return `/card/${encodeURIComponent(card.username)}?${query}`;
}

export function readCardSnapshot(
  username: string,
  params: Record<string, string | string[] | undefined>,
): CardSnapshot | null {
  const { name, class: classId } = params;
  const count = (key: string, max: number) => {
    const value = params[key];
    return typeof value === "string" && /^\d{1,6}$/.test(value) && Number(value) <= max
      ? Number(value)
      : null;
  };
  const countries = count("countries", 250);
  const continents = count("continents", 7);
  const stamps = count("stamps", 250);
  const points = count("points", 999999);
  if (
    !snapshotHandle.test(username) ||
    typeof name !== "string" || !name.trim() || name.length > 40 ||
    typeof classId !== "string" || !TRAVELLER_CLASSES.some((item) => item.id === classId) ||
    countries === null || continents === null || stamps === null || points === null
  ) return null;

  const theme = params.theme === "day" || params.theme === "night" ? params.theme : undefined;
  return { username, name: name.trim(), classId, countries, continents, stamps, points, ...(theme ? {theme} : {}) };
}

export function getCardClass(card: CardSnapshot) {
  return TRAVELLER_CLASSES.find((item) => item.id === card.classId) ?? TRAVELLER_CLASSES[0];
}

export function cardImagePath(card: CardSnapshot, format: CardFormat = "og"): string {
  const travellerClass = getCardClass(card);
  const query = new URLSearchParams({
    username: card.username,
    ...(card.theme ? {theme:card.theme} : {}),
    format,
    name: card.name,
    tier: getCabinTier(card.points, card.continents).tier,
    class: travellerClass.name,
    classId: travellerClass.id,
    tagline: travellerClass.oneLiner,
    countries: String(card.countries),
    continents: String(card.continents),
    stamps: String(card.stamps),
    points: String(card.points),
  });
  return `/api/og?${query}`;
}

export function xShareIntent(cardUrl: string): string {
  return `https://twitter.com/intent/tweet?${new URLSearchParams({ url: cardUrl })}`;
}
