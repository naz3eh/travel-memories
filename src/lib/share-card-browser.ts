import satori from "satori";
import { CARD_DIMENSIONS, getCardClass, type CardFormat, type CardSnapshot, type ShareCardPercentiles } from "./share-card";
import { shareCardArtwork } from "./share-card-artwork";
import { loadCardAssets } from "./share-card-assets";

const assets = new Map<string, ReturnType<typeof loadCardAssets>>();

// Called only in the owner's browser after a saved data change, never by GET/OG.
// No foreignObject, screenshots, server renderer, or image optimisation service.
export async function renderCardPng(card: CardSnapshot, format: CardFormat,
  percentiles?: ShareCardPercentiles | null): Promise<Blob> {
  const classId = getCardClass(card).id;
  const assetKey = `${classId}:${card.homeCountryCode ?? ""}`;
  if (!assets.has(assetKey)) {
    const pending = loadCardAssets(async file => {
      const response = await fetch(file);
      if (!response.ok) throw new Error("Card artwork could not be loaded.");
      return response.arrayBuffer();
    }, classId, card.homeCountryCode);
    assets.set(assetKey, pending);
    void pending.catch(() => assets.delete(assetKey));
  }
  const loaded = await assets.get(assetKey)!;
  const size = CARD_DIMENSIONS[format];
  const svg = await satori(shareCardArtwork(card, format, loaded.artwork, percentiles), {
    ...size, fonts: loaded.fonts,
  });
  const source = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
  try {
    const image = new Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("Card image could not be prepared."));
      image.src = source;
    });
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("PNG export is unavailable in this browser.");
    context.drawImage(image, 0, 0);
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob(
      blob => blob ? resolve(blob) : reject(new Error("PNG export failed.")), "image/png",
    ));
  } finally { URL.revokeObjectURL(source); }
}
