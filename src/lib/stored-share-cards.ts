import { createClient } from "./supabase/client";
import { loadCanonicalShareCard } from "./canonical-share-card";
import { fetchLeaderboard } from "./leaderboard-fetch";
import { leaderboardPercentiles } from "./leaderboard";
import { CARD_DIMENSIONS, cardRevision, cardStorageDirectory, demoCardPercentiles, storedCardUrl,
  SHARE_CARD_BUCKET, type CardFormat, type CardSnapshot } from "./share-card";
import type { TravellerPassportData } from "./types";

export type StoredCard = {
  card: CardSnapshot;
  percentiles: { homePct: number; worldPct: number } | null;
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
  if (!card.storageOwner) return { card, percentiles: demoCardPercentiles(card.points) }; // Demo PNGs were built once.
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
  let percentiles: StoredCard["percentiles"];
  if (saved.ok) {
    const stored = await saved.json() as { percentiles?: StoredCard["percentiles"] };
    percentiles = stored.percentiles ?? null;
  } else {
    percentiles = leaderboardPercentiles(await fetchLeaderboard(undefined, card.homeCountryCode), card.username, card.homeCountryCode ?? "", card.points);
    const { renderCardPng } = await import("./share-card-browser");
    const bucket = client.storage.from(SHARE_CARD_BUCKET);
    const upload = async (file: string, body: Blob) => {
      assertCurrent();
      const { error } = await bucket.upload(`${directory}/${file}`, body, {
        contentType: body.type, cacheControl: "31536000", upsert: false,
      });
      if (error && !("statusCode" in error && String(error.statusCode) === "409")) throw error;
    };
    for (const theme of ["day", "night"] as const) {
      for (const format of Object.keys(CARD_DIMENSIONS) as CardFormat[]) {
        const file = `${theme}-${format}.png`;
        if ((await fetch(storedCardUrl(directory, file), { method: "HEAD", cache: "no-store" })).ok) continue;
        await upload(file, await renderCardPng({ ...card, theme }, format, percentiles));
      }
    }
    await upload("snapshot.json", new Blob([JSON.stringify({ ...card, percentiles })], { type: "application/json" }));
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
