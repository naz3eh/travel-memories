import { TRAVELLER_CLASSES } from "@/lib/scoring";
import { sha256 } from "@noble/hashes/sha256";
import { bytesToHex } from "@noble/hashes/utils";
import { getSupabaseConfiguration } from "./supabase/environment";
import type { Profile, ScoreBreakdown } from "@/lib/types";

export const CARD_DIMENSIONS = {
  og: { width: 1600, height: 900 },
  square: { width: 1600, height: 1600 },
  story: { width: 1080, height: 1920 },
};

export type CardFormat = keyof typeof CARD_DIMENSIONS;

export type ShareCardPercentiles = {
  homePct: number;
  worldPct: number;
  homeCohortSize: number;
  worldCohortSize: number;
};

export type CardSnapshot = {
  username: string;
  name: string;
  classId: string;
  countries: number;
  continents: number;
  stamps: number;
  points: number;
  theme?: "day" | "night";
  homeCountryCode?: string;
  storageOwner?: string;
  dataVersion?: string;
  /** Verified server publication pointer; permits pre-versioned PNGs to age out. */
  publishedRevision?: string;
};

export const SHARE_CARD_BUCKET = "share-cards";
export const CARD_ART_VERSION = "v4";
export function hasCurrentShareCardManifest(value: unknown): boolean {
  return value !== null && typeof value === "object" && !Array.isArray(value) &&
    "renderVersion" in value && value.renderVersion === CARD_ART_VERSION;
}
const ownerPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export const isCardOwner = (owner: string) => ownerPattern.test(owner);
export const isCardFormat = (format: string): format is CardFormat => Object.hasOwn(CARD_DIMENSIONS, format);

// Theme/format share one revision. Every persisted owner data version gets new
// files, even when an edit (bio/privacy/new stamp) leaves the visible score equal.
export function cardRevision(card: CardSnapshot): string {
  return bytesToHex(sha256(JSON.stringify([
    CARD_ART_VERSION, card.username, card.name, card.homeCountryCode ?? "",
    card.classId, card.countries, card.continents, card.stamps, card.points,
    ...(card.dataVersion ? [card.dataVersion] : []),
  ])));
}

export function cardStorageDirectory(card: CardSnapshot): string {
  return `${card.storageOwner ?? "demo"}/${card.publishedRevision ?? cardRevision(card)}`;
}

export function storedCardUrl(directory: string, file: string): string {
  const configuration = getSupabaseConfiguration();
  if (!configuration) throw new Error("Supabase is not configured.");
  return `${configuration.url}/storage/v1/object/public/${SHARE_CARD_BUCKET}/${directory}/${file}`;
}

// Legacy browser passports may contain capitals; new account handles are lowercase.
export const PASSPORT_HANDLE_PATTERN = "[a-zA-Z0-9_]([a-zA-Z0-9._]{0,28}[a-zA-Z0-9_])?";
const passportHandle = new RegExp(`^${PASSPORT_HANDLE_PATTERN}$`);

export const isPassportHandle = (value: string) => passportHandle.exec(value)?.[0] === value;

export function makeCardSnapshot(profile: Profile, score: ScoreBreakdown, theme?: "day" | "night"): CardSnapshot {
  return {
    username: profile.username,
    name: profile.displayName.trim().slice(0, 40) || profile.username,
    classId: score.travellerClass.id,
    countries: score.visitedCount,
    continents: score.continentsCount,
    stamps: score.stampedCountriesCount,
    points: Math.min(score.total, 999999),
    homeCountryCode: profile.homeCountryCode.toUpperCase(),
    ...(isCardOwner(profile.id) ? { storageOwner: profile.id } : {}),
    ...(isCardOwner(profile.id) && profile.shareCardDataVersion ? { dataVersion: profile.shareCardDataVersion } : {}),
    ...(theme ? {theme} : {}),
  };
}

export function cardSharePath(card: CardSnapshot): string {
  const path = `/card/${encodeURIComponent(card.username)}`;
  return card.theme === "night" ? `${path}?theme=night` : path;
}

export function getCardClass(card: CardSnapshot) {
  return TRAVELLER_CLASSES.find((item) => item.id === card.classId) ?? TRAVELLER_CLASSES[0];
}

export function cardImagePath(card: CardSnapshot, format: CardFormat = "og"): string {
  if (!isCardFormat(format)) throw new Error("Unsupported share-card format.");
  const file = `${card.theme ?? "day"}-${format}.png`;
  const directory = cardStorageDirectory(card);
  return card.storageOwner
    ? storedCardUrl(directory, file)
    : `/assets/share-cards/${directory}/${file}`;
}

export function xShareIntent(cardUrl: string): string {
  return `https://twitter.com/intent/tweet?${new URLSearchParams({ url: cardUrl })}`;
}
