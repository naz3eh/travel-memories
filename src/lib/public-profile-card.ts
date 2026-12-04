import { unstable_cache } from "next/cache";
import { resolvePalette } from "./palettes";
import { loadCanonicalShareCard } from "./canonical-share-card";
import { cardRevision, hasCurrentShareCardManifest, isCardOwner, storedCardUrl, type CardSnapshot } from "./share-card";

// Cached anonymous reader; never trust storage manifest content as statistics.
const readPublishedProfileCard = async (username: string): Promise<CardSnapshot | null> => {
  try {
    const source = await loadCanonicalShareCard(username);
    if (!source) return null;
    const { card, revisionPointer } = source;
    if (!card.storageOwner) return card;
    if (!isCardOwner(card.storageOwner)) return null;
    if (typeof revisionPointer !== "string" || !revisionPointer) return null;
    const manifest = await fetch(storedCardUrl(`${card.storageOwner}/${revisionPointer}`, "snapshot.json"), { cache: "no-store" });
    if (!manifest.ok) return null;
    const publication: unknown = await manifest.json();
    if (!hasCurrentShareCardManifest(publication)) return null;
    const paletteId = resolvePalette((publication as { paletteId?: unknown }).paletteId);
    const publishedCard = { ...card, paletteId };
    // Old published hashes omitted dataVersion; a non-null DB pointer is still
    // valid until an edit clears it, so check both canonical fingerprints.
    const legacyRevision = cardRevision({ ...publishedCard, dataVersion: undefined });
    if (revisionPointer !== cardRevision(publishedCard) && revisionPointer !== legacyRevision) return null;
    return { ...publishedCard, publishedRevision: revisionPointer };
  } catch { return null; }
};

const readCachedPublicProfileCard = unstable_cache(readPublishedProfileCard,
  ["public-cards-v7"], { revalidate: 600, tags: ["public-cards"] });

export function publicProfileCard(username: string): Promise<CardSnapshot | null> {
  return readCachedPublicProfileCard(username);
}
