import { unstable_cache } from "next/cache";
import { loadCanonicalShareCard } from "./canonical-share-card";
import { cardRevision, isCardOwner, storedCardUrl, type CardSnapshot } from "./share-card";

// Cached anonymous reader; never trust storage manifest content as statistics.
export const publicProfileCard = unstable_cache(async (username: string): Promise<CardSnapshot | null> => {
  try {
    const source = await loadCanonicalShareCard(username);
    if (!source) return null;
    const { card, revisionPointer } = source;
    if (!card.storageOwner) return card;
    if (!isCardOwner(card.storageOwner) || revisionPointer !== cardRevision(card)) return null;
    const manifest = await fetch(storedCardUrl(`${card.storageOwner}/${revisionPointer}`, "snapshot.json"), { cache: "no-store" });
    return manifest.ok ? card : null;
  } catch { return null; }
}, ["public-cards-v2"], { revalidate: 600, tags: ["public-cards"] });
