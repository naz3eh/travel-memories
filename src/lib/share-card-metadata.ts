import type { Metadata } from "next";
import { CARD_DIMENSIONS } from "@/lib/share-card";

export async function shareCardMetadata(
  title: string,
  description: string,
  pagePath: string,
  imagePath?: string,
): Promise<Metadata> {
  const origin = new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://travel-memories-green.vercel.app");
  const url = new URL(pagePath, origin);
  const image = imagePath ? {
    url: new URL(imagePath, origin),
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
