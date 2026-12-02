import { unstable_cache } from "next/cache";
import { loadCanonicalShareCard } from "./canonical-share-card";
import { cardRevision, hasCurrentShareCardManifest, isCardOwner, storedCardUrl, type CardSnapshot } from "./share-card";

// Cached anonymous reader; never trust storage manifest content as statistics.
export const publicProfileCard = unstable_cache(async (username: string): Promise<CardSnapshot | null> => {
  try {
    const source = await loadCanonicalShareCard(username);
    if (!source) return null;
    const { card, revisionPointer } = source;
    if (!card.storageOwner) return card;
    if (!isCardOwner(card.storageOwner)) return null;
    // Old published hashes omitted dataVersion. A non-null DB pointer is still
    // valid until an edit clears it; check its hash against canonical facts too.
    const legacyRevision = cardRevision({ ...card, dataVersion: undefined });
    if (revisionPointer !== cardRevision(card) && revisionPointer !== legacyRevision) return null;
    const manifest = await fetch(storedCardUrl(`${card.storageOwner}/${revisionPointer}`, "snapshot.json"), { cache: "no-store" });
    if (!manifest.ok || !hasCurrentShareCardManifest(await manifest.json())) return null;
    return { ...card, publishedRevision: revisionPointer };
  } catch { return null; }
}, ["public-cards-v5"], { revalidate: 600, tags: ["public-cards"] });
