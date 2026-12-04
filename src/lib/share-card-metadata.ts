import type { Metadata } from "next";
import { CARD_DIMENSIONS, getCardClass, profileSharePath, type CardSnapshot } from "@/lib/share-card";
import { isPositiveShareCardStat, shareCardStats } from "@/lib/share-card-highlights";
import { siteUrl } from "@/lib/site";

export async function shareCardMetadata(
  title: string,
  description: string,
  pagePath: string,
  imagePath?: string,
): Promise<Metadata> {
  const url = siteUrl(pagePath);
  const image = imagePath ? {
    url: siteUrl(imagePath),
    ...CARD_DIMENSIONS.og,
    alt: title,
  } : undefined;

  return {
    // A string, not the URL: Next resolves a URL canonical against the current
    // route (/u/name, /@name/card) instead of using it as given.
    alternates: { canonical: url.href },
    title,
    description,
    openGraph: { type: "website", url, title, description, ...(image ? { images: [image] } : {}) },
    twitter: {
      card: image ? "summary_large_image" : "summary",
      title,
      description,
      ...(image ? { images: [image] } : {}),
    },
  };
}

export function cardShareDescription(card: CardSnapshot): string {
  const stats = shareCardStats(card).map(({ value, label }) => `${value} ${label}`);
  if (isPositiveShareCardStat(card.points)) stats.push(`${card.points} Traveller Score points`);
  return stats.length ? stats.join(" · ") : "Explore this travel passport, then create your own.";
}

/** Tags for a passport link, the same on /@username and /@username/card; canonical is the profile. */
export function passportShareMetadata(card: CardSnapshot, imagePath?: string): Promise<Metadata> {
  return shareCardMetadata(`${card.name} · ${getCardClass(card).name} | Travel Memories`,
    cardShareDescription(card), profileSharePath(card.username), imagePath);
}
