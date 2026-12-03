import type { Metadata } from "next";
import { CARD_DIMENSIONS } from "@/lib/share-card";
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
    alternates: { canonical: url },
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
