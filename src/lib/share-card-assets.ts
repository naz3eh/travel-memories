import type { Font } from "satori";
import type { CardArtworkAssets } from "./share-card-artwork";

const fontFiles = [
  ["FrauncesItalic", "fraunces-italic-500.ttf", "italic", 500],
  ["FrauncesBold", "fraunces-bold-700.ttf", "normal", 700],
  ["Manrope", "manrope-400.ttf", "normal", 400],
  ["Manrope", "manrope-600.ttf", "normal", 600],
  ["Manrope", "manrope-700.ttf", "normal", 700],
  ["IBMPlexMono", "ibm-plex-mono-400.ttf", "normal", 400],
] as const;

// Both the local demo prebuilder and the lazy browser renderer use these assets.
export async function loadCardAssets(read: (file: string) => Promise<ArrayBuffer>, classId: string, homeCode?: string) {
  const uri = async (file: string, mime: string) => {
    const bytes = new Uint8Array(await read(file));
    let binary = "";
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return `data:${mime};base64,${btoa(binary)}`;
  };
  const [fonts, stampWatermarks, realStamps, paperGrain, mascot, homeFlag] = await Promise.all([
    Promise.all(fontFiles.map(async ([name, file, style, weight]): Promise<Font> => ({
      name, style, weight, data: await read(`/fonts/og/${file}`),
    }))),
    Promise.all(["02-portugal.svg", "03-nepal.svg"].map(file => uri(`/assets/stamps/${file}`, "image/svg+xml"))),
    Promise.all(["japan-exit-real.jpg", "japan-entry-real.jpg"].map(file => uri(`/assets/og/${file}`, "image/jpeg"))),
    uri("/assets/v4/crinkle.png", "image/png"),
    uri(`/assets/mascots/${classId}.svg`, "image/svg+xml"),
    homeCode ? uri(`/assets/flags/v1/${homeCode.toLowerCase()}.svg`, "image/svg+xml") : Promise.resolve(undefined),
  ]);
  const artwork: CardArtworkAssets = { stampWatermarks, realStamps, paperGrain, homeFlag, mascots: { [classId]: mascot } };
  return { fonts, artwork };
}
