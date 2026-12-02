import { unstable_cache } from "next/cache";
import { resolvePalette, type PaletteId } from "./palettes";
import { loadCanonicalShareCard } from "./canonical-share-card";
import { cardRevision, hasCurrentShareCardManifest, isCardOwner, storedCardUrl, type CardSnapshot } from "./share-card";
import { isSharedDatabasePreview } from "./shared-preview";

// Cached anonymous reader; never trust storage manifest content as statistics.
const readPublishedProfileCard = async (username: string, requestedPalette?: PaletteId): Promise<CardSnapshot | null> => {
  try {
    const source = await loadCanonicalShareCard(username);
    if (!source) return null;
    const { card, revisionPointer } = source;
    if (!card.storageOwner) return card;
    if (!isCardOwner(card.storageOwner)) return null;
    if (typeof revisionPointer !== "string" || !revisionPointer) return null;
    const revision = requestedPalette ? cardRevision({ ...card, paletteId: requestedPalette }) : revisionPointer;
    const manifest = await fetch(storedCardUrl(`${card.storageOwner}/${revision}`, "snapshot.json"), { cache: "no-store" });
    if (!manifest.ok) return null;
    const publication: unknown = await manifest.json();
    if (!hasCurrentShareCardManifest(publication)) return null;
    const paletteId = resolvePalette((publication as { paletteId?: unknown }).paletteId);
    if (requestedPalette && paletteId !== requestedPalette) return null;
    const publishedCard = { ...card, paletteId };
    // Old published hashes omitted dataVersion; a non-null DB pointer is still
    // valid until an edit clears it, so check both canonical fingerprints.
    const legacyRevision = cardRevision({ ...publishedCard, dataVersion: undefined });
    if (requestedPalette) {
      if (revision !== cardRevision(publishedCard)) return null;
    } else if (revisionPointer !== cardRevision(publishedCard) && revisionPointer !== legacyRevision) return null;
    return { ...publishedCard, publishedRevision: revision };
  } catch { return null; }
};

const readCachedPublicProfileCard = unstable_cache(readPublishedProfileCard,
  ["public-cards-v7"], { revalidate: 600, tags: ["public-cards"] });

export async function publicProfileCard(username: string, requestedPalette?: PaletteId): Promise<CardSnapshot | null> {
  if (!isSharedDatabasePreview()) return readCachedPublicProfileCard(username, requestedPalette);

  try {
    const source = await loadCanonicalShareCard(username);
    if (!source) return null;
    if (!source.card.storageOwner || !isCardOwner(source.card.storageOwner)) return source.card;
    return {
      ...source.card,
      paletteId: requestedPalette ?? resolvePalette(source.card.paletteId),
    };
  } catch { return null; }
}
