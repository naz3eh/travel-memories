import { createClient } from "./supabase/client";
import { loadCanonicalShareCard } from "./canonical-share-card";
import { fetchLeaderboard } from "./leaderboard-fetch";
import { leaderboardPercentiles } from "./leaderboard";
import { getPreviewPalette, type PaletteId } from "./palettes";
import { CARD_ART_VERSION, CARD_DIMENSIONS, cardRevision, cardStorageDirectory, hasCurrentShareCardManifest, isCardOwner, storedCardUrl,
  SHARE_CARD_BUCKET, type CardFormat, type CardSnapshot, type ShareCardPercentiles } from "./share-card";
import { isSharedDatabasePreview } from "./shared-preview";
import type { TravellerPassportData } from "./types";

export type StoredCard = {
  card: CardSnapshot;
  percentiles: ShareCardPercentiles | null;
  dataVersion?: string;
};
const pending = new Map<string, Promise<StoredCard>>();
let latestChange: ReturnType<typeof setTimeout> | undefined;
let sessionGeneration = 0;
export function resetStoredCardSession() {
  sessionGeneration++;
  clearTimeout(latestChange);
  pending.clear();
}
export async function revalidatePublicPages() {
  const client = createClient();
  const session = client ? (await client.auth.getSession()).data.session : null;
  if (!session) return;
  const response = await fetch("/api/cache/revalidate", {
    method: "POST", headers: { Authorization: `Bearer ${session.access_token}` },
  });
  if (!response.ok) throw new Error("Public pages could not be refreshed.");
}

type StoredCardManifest = { renderVersion?: string; percentiles?: StoredCard["percentiles"] };

async function readStoredCardManifest(response: Response): Promise<StoredCardManifest | null> {
  if (!response.ok) {
    if (response.status === 400 || response.status === 404) return null;
    throw new Error("The stored card manifest could not be read.");
  }
  const manifest: StoredCardManifest | null = await response.json().catch(() => null);
  if (!hasCurrentShareCardManifest(manifest)) {
    throw new Error("The stored card manifest is outdated or invalid. Please try again.");
  }
  return manifest;
}

async function prepare(username: string, expectedVersion: string | undefined, paletteId: PaletteId): Promise<StoredCard> {
  const generation = sessionGeneration;
  const assertCurrent = () => {
    if (generation !== sessionGeneration) throw new Error("Account changed. Open Share again.");
  };
  const source = await loadCanonicalShareCard(username);
  assertCurrent();
  if (!source) throw new Error("This passport is not publicly shareable.");
  const card = { ...source.card, paletteId };
  const { dataVersion } = source;
  if (isSharedDatabasePreview() && card.storageOwner) return { card, percentiles: null, dataVersion };
  if (!card.storageOwner) return { card, percentiles: null };
  if (!dataVersion || (expectedVersion && dataVersion !== expectedVersion)) {
    throw new Error("Your passport changed. Please prepare the latest card.");
  }
  const client = createClient();
  if (!client) throw new Error("Sign in to save a shareable card.");
  const { data: { session } } = await client.auth.getSession();
  if (session?.user.id !== card.storageOwner) throw new Error("Only the owner can prepare this card.");
  const directory = cardStorageDirectory(card);
  const manifest = storedCardUrl(directory, "snapshot.json");
  let stored = await readStoredCardManifest(await fetch(manifest, { cache: "no-store" }));
  let percentiles: StoredCard["percentiles"] = stored?.percentiles ?? null;
  if (!stored) {
    const bucket = client.storage.from(SHARE_CARD_BUCKET);
    const { data: existingObjects, error: listError } = await bucket.list(directory, { limit: 100 });
    if (listError) throw listError;
    const existing = new Set((existingObjects ?? []).map(object => object.name));
    if (existing.has("snapshot.json")) {
      stored = await readStoredCardManifest(await fetch(manifest, { cache: "no-store" }));
      if (!stored) throw new Error("A share card is still being published. Please try again.");
      percentiles = stored.percentiles ?? null;
    } else {
      percentiles = leaderboardPercentiles(await fetchLeaderboard(undefined, card.homeCountryCode), card.username, card.homeCountryCode ?? "", card.points);
      const { renderCardPng } = await import("./share-card-browser");
      const uploadPng = async (file: string, body: Blob) => {
        if (existing.has(file)) return;
        assertCurrent();
        const { error } = await bucket.upload(`${directory}/${file}`, body, {
          contentType: body.type, cacheControl: "31536000", upsert: false,
          metadata: { passportDataVersion: dataVersion },
        });
        if (error) {
          const { data: objects, error: checkError } = await bucket.list(directory, { limit: 100 });
          if (checkError || !objects?.some(object => object.name === file)) throw error;
        }
        existing.add(file);
      };
      for (const theme of ["day", "night"] as const) {
        for (const format of Object.keys(CARD_DIMENSIONS) as CardFormat[]) {
          const file = `${theme}-${format}.png`;
          if (!existing.has(file)) await uploadPng(file, await renderCardPng({ ...card, theme }, format, percentiles));
        }
      }
      const manifestFile = `${directory}/snapshot.json`;
      const snapshot = new Blob([JSON.stringify({ ...card, percentiles, renderVersion: CARD_ART_VERSION })], { type: "application/json" });
      assertCurrent();
      const { error: manifestError } = await bucket.upload(manifestFile, snapshot, {
        contentType: snapshot.type, cacheControl: "31536000", upsert: false,
        metadata: { passportDataVersion: dataVersion },
      });
      if (manifestError) {
        stored = await readStoredCardManifest(await fetch(manifest, { cache: "no-store" }));
        if (stored) percentiles = stored.percentiles ?? null;
        else throw manifestError;
      }
    }
  }
  assertCurrent();
  const { error, data } = await client.from("profiles")
    .update({ share_card_revision: cardRevision(card) })
    .eq("id", card.storageOwner).eq("share_card_data_version", dataVersion)
    .select("id");
  if (error) throw error;
  if (!data?.length) throw new Error("Your passport changed. Please prepare the new card.");
  assertCurrent();
  await revalidatePublicPages();
  return { card, percentiles, dataVersion };
}

export function ensureStoredCard(username: string, expectedVersion?: string): Promise<StoredCard> {
  const paletteId = getPreviewPalette();
  const key = `${sessionGeneration}/${username}/${expectedVersion ?? ""}/${paletteId}`;
  if (!pending.has(key)) {
    const job = prepare(username, expectedVersion, paletteId).finally(() => pending.delete(key));
    pending.set(key, job);
  }
  return pending.get(key)!;
}

export function scheduleStoredCard(passport: TravellerPassportData) {
  clearTimeout(latestChange);
  if (passport.profile.visibility === "private" ||
    (isSharedDatabasePreview() && isCardOwner(passport.profile.id))) return;
  latestChange = setTimeout(() => {
    void ensureStoredCard(passport.profile.username, passport.profile.shareCardDataVersion).catch(error =>
      console.error("Share card preparation failed", { countryCode: passport.profile.homeCountryCode,
        message: error instanceof Error ? error.message : "Storage or database error" }));
  }, 10_000);
}
