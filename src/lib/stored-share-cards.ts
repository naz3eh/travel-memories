import { createClient } from "./supabase/client";
import { loadCanonicalShareCard } from "./canonical-share-card";
import { fetchLeaderboard } from "./leaderboard-fetch";
import { leaderboardPercentiles } from "./leaderboard";
import { CARD_ART_VERSION, CARD_DIMENSIONS, cardRevision, cardStorageDirectory, hasCurrentShareCardManifest, storedCardUrl,
  SHARE_CARD_BUCKET, type CardFormat, type CardSnapshot, type ShareCardPercentiles } from "./share-card";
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

async function prepare(username: string, expectedVersion?: string): Promise<StoredCard> {
  const generation = sessionGeneration;
  const assertCurrent = () => {
    if (generation !== sessionGeneration) throw new Error("Account changed. Open Share again.");
  };
  const source = await loadCanonicalShareCard(username);
  assertCurrent();
  if (!source) throw new Error("This passport is not publicly shareable.");
  const { card, dataVersion } = source;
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
  const saved = await fetch(manifest, { cache: "no-store" });
  if (!saved.ok && saved.status !== 400 && saved.status !== 404) {
    throw new Error("The stored card manifest could not be read.");
  }
  const stored: { renderVersion?: string; percentiles?: StoredCard["percentiles"] } | null = saved.ok
    ? await saved.json().catch(() => null)
    : null;
  const hasCurrentManifest = hasCurrentShareCardManifest(stored);
  let percentiles: StoredCard["percentiles"];
  if (hasCurrentManifest) {
    percentiles = stored?.percentiles ?? null;
  } else {
    percentiles = leaderboardPercentiles(await fetchLeaderboard(undefined, card.homeCountryCode), card.username, card.homeCountryCode ?? "", card.points);
    const { renderCardPng } = await import("./share-card-browser");
    const bucket = client.storage.from(SHARE_CARD_BUCKET);
    const pngFiles = ["day", "night"].flatMap(theme =>
      (Object.keys(CARD_DIMENSIONS) as CardFormat[]).map(format => `${directory}/${theme}-${format}.png`));
    const manifestFile = `${directory}/snapshot.json`;
    if (saved.ok) {
      assertCurrent();
      const { error } = await bucket.remove([...pngFiles, manifestFile]);
      if (error) throw error;
    }
    const existing = new Set<string>();
    if (!saved.ok) {
      const { data: existingObjects, error: listError } = await bucket.list(directory, { limit: 100 });
      if (listError) throw listError;
      for (const object of existingObjects ?? []) existing.add(object.name);
      if (existing.has("snapshot.json")) {
        assertCurrent();
        const { error } = await bucket.remove([...pngFiles, manifestFile]);
        if (error) throw error;
        existing.clear();
      }
    }
    const uploadPng = async (file: string, body: Blob) => {
      if (existing.has(file)) return;
      assertCurrent();
      const { error } = await bucket.upload(`${directory}/${file}`, body, {
        contentType: body.type, cacheControl: "31536000", upsert: false,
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
        if (existing.has(file)) continue;
        await uploadPng(file, await renderCardPng({ ...card, theme }, format, percentiles));
      }
    }
    const snapshot = new Blob([JSON.stringify({ ...card, percentiles, renderVersion: CARD_ART_VERSION })], { type: "application/json" });
    assertCurrent();
    const { error: manifestError } = await bucket.upload(manifestFile, snapshot, {
      contentType: snapshot.type, cacheControl: "31536000", upsert: false,
    });
    if (manifestError) {
      const currentManifest = await fetch(manifest, { cache: "no-store" });
      const current = currentManifest.ok ? await currentManifest.json().catch(() => null) : null;
      if (hasCurrentShareCardManifest(current)) {
        percentiles = current?.percentiles ?? null;
      } else if (currentManifest.ok || currentManifest.status === 400 || currentManifest.status === 404) {
        assertCurrent();
        const { error: removeError } = await bucket.remove([...pngFiles, manifestFile]);
        if (removeError) throw removeError;
        existing.clear();
        for (const theme of ["day", "night"] as const) {
          for (const format of Object.keys(CARD_DIMENSIONS) as CardFormat[]) {
            const file = `${theme}-${format}.png`;
            await uploadPng(file, await renderCardPng({ ...card, theme }, format, percentiles));
          }
        }
        assertCurrent();
        const { error: retryError } = await bucket.upload(manifestFile, new Blob([JSON.stringify({ ...card, percentiles, renderVersion: CARD_ART_VERSION })], { type: "application/json" }), {
          contentType: "application/json", cacheControl: "31536000", upsert: false,
        });
        if (retryError) throw retryError;
      } else {
        throw manifestError;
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
  const key = `${sessionGeneration}/${username}/${expectedVersion ?? ""}`;
  if (!pending.has(key)) {
    const job = prepare(username, expectedVersion).finally(() => pending.delete(key));
    pending.set(key, job);
  }
  return pending.get(key)!;
}

export function scheduleStoredCard(passport: TravellerPassportData) {
  clearTimeout(latestChange);
  if (passport.profile.visibility === "private") return;
  latestChange = setTimeout(() => {
    void ensureStoredCard(passport.profile.username, passport.profile.shareCardDataVersion).catch(error =>
      console.error("Share card preparation failed", { countryCode: passport.profile.homeCountryCode,
        message: error instanceof Error ? error.message : "Storage or database error" }));
  }, 800);
}
