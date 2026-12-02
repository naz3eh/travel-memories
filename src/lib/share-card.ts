import { TRAVELLER_CLASSES } from "@/lib/scoring";
import { getPreviewPalette, type PaletteId } from "@/lib/palettes";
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
  paletteId: PaletteId;
  theme?: "day" | "night";
  homeCountryCode?: string;
  storageOwner?: string;
  dataVersion?: string;
  /** Verified server publication pointer; permits pre-versioned PNGs to age out. */
  publishedRevision?: string;
};

export const SHARE_CARD_BUCKET = "share-cards";
export const CARD_ART_VERSION = "v5";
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
    CARD_ART_VERSION, card.paletteId, card.username, card.name, card.homeCountryCode ?? "",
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

export function makeCardSnapshot(
  profile: Profile,
  score: ScoreBreakdown,
  theme?: "day" | "night",
  paletteId: PaletteId = getPreviewPalette(),
): CardSnapshot {
  return {
    username: profile.username,
    name: profile.displayName.trim().slice(0, 40) || profile.username,
    classId: score.travellerClass.id,
    countries: score.visitedCount,
    continents: score.continentsCount,
    stamps: score.stampedCountriesCount,
    points: Math.min(score.total, 999999),
    paletteId,
    homeCountryCode: profile.homeCountryCode.toUpperCase(),
    ...(isCardOwner(profile.id) ? { storageOwner: profile.id } : {}),
    ...(isCardOwner(profile.id) && profile.shareCardDataVersion ? { dataVersion: profile.shareCardDataVersion } : {}),
    ...(theme ? {theme} : {}),
  };
}

export function cardSharePath(card: CardSnapshot): string {
  const path = `/@${encodeURIComponent(card.username)}/card`;
  const query = new URLSearchParams({ palette: card.paletteId });
  if (card.theme === "night") query.set("theme", "night");
  return `${path}?${query.toString()}`;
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

const SHARE_LINES: Record<string, string> = {
  centurion: "Triple digits, and still adding stamps.",
  "ink-collector": "Every page earns its ink.",
  "off-map-explorer": "I go where the map gets quiet.",
  "full-set": "Every continent is on the list.",
  "border-hopper": "The road is my runway.",
  "long-hauler": "Long haul, short nap.",
  "window-seat": "My second home is at 35,000 feet.",
  "weekend-escapist": "Friday out, Monday back.",
  "memory-keeper": "Collecting moments, not just miles.",
  globetrotter: "My passport is always within reach.",
  wanderer: "Curious, unhurried, already planning.",
  fledgling: "First stamps, bigger plans.",
};

function shareCount(value: number, label: string): string | null {
  if (!Number.isSafeInteger(value) || value < 0) return null;
  const plural = label === "country" ? "countries" : `${label}s`;
  return `${value} ${value === 1 ? label : plural}`;
}

const X_URL_WEIGHT = 23;
const X_UNICODE_WEIGHTING_MARGIN = 8;

function fitXText(text: string, maxLength: number): string {
  const characters = Array.from(text);
  if (characters.length <= maxLength) return text;
  const prefix = characters.slice(0, Math.max(0, maxLength - 1)).join("").trimEnd();
  const boundary = prefix.lastIndexOf(" ");
  const body = boundary > 0 ? prefix.slice(0, boundary) : prefix;
  return body ? `${body}…` : "";
}

export function xShareText(card: CardSnapshot, cardUrl: string): string {
  const travellerClass = getCardClass(card);
  const counts = [shareCount(card.countries, "country"), shareCount(card.continents, "continent")]
    .filter((value): value is string => value !== null);
  const intro = `I'm ${travellerClass.name} ✈️${counts.length ? ` ${counts.join(", ")}.` : ""}`;
  const cta = "What kind of traveller are you? Find yours 👇";
  const hook = SHARE_LINES[travellerClass.id] ?? travellerClass.oneLiner;
  const draft = `${intro} ${hook} ${cta}`;
  // X weights every URL as a 23-character t.co link; leave room for emoji weighting too.
  const textBudget = 280 - X_UNICODE_WEIGHTING_MARGIN - (cardUrl ? X_URL_WEIGHT + 1 : 0);
  return fitXText(draft, textBudget);
}

export function xShareIntent(card: CardSnapshot, cardUrl: string): string {
  const intent = new URL("https://x.com/intent/post");
  intent.searchParams.set("text", xShareText(card, cardUrl));
  intent.searchParams.set("url", cardUrl);
  return intent.toString();
}
