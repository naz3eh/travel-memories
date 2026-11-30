import type { Metadata } from "next";
import { headers } from "next/headers";
import { CARD_DIMENSIONS } from "@/lib/share-card";

export async function shareCardMetadata(
  title: string,
  description: string,
  pagePath: string,
  imagePath: string,
): Promise<Metadata> {
  const requestHeaders = await headers();
  const host = requestHeaders.get("host");
  const local = host?.startsWith("localhost:") || host?.startsWith("127.0.0.1:");
  const origin = host
    ? new URL(`${local ? "http" : "https"}://${host}`)
    : new URL("https://travel-memories-green.vercel.app");
  const url = new URL(pagePath, origin);
  const image = {
    url: new URL(imagePath, origin),
    ...CARD_DIMENSIONS.og,
    alt: title,
  };

  return {
    title,
    description,
    openGraph: { type: "website", url, title, description, images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}
