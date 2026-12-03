import fs from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import demos from "../src/lib/demo-passports.json";
import { calculateTravellerScore } from "../src/lib/scoring";
import { CARD_DIMENSIONS, cardStorageDirectory, getCardClass, makeCardSnapshot, type CardFormat } from "../src/lib/share-card";
import { loadCardAssets } from "../src/lib/share-card-assets";
import { shareCardArtwork } from "../src/lib/share-card-artwork";
import { COUNTRIES } from "../src/lib/countries";
import { PALETTES, type PaletteId } from "../src/lib/palettes";
import type { TravellerPassportData } from "../src/lib/types";

// Local/build-time only. Demo cards are regular immutable public files.
const publicDir = path.join(process.cwd(), "public");
async function main() {
const flagsDir = path.join(publicDir, "assets/flags/v1");
await fs.mkdir(flagsDir, { recursive: true });
for (const country of COUNTRIES) {
  const flag = country.code.toLowerCase();
  await fs.copyFile(path.join(process.cwd(), "node_modules/flag-icons/flags/4x3", `${flag}.svg`),
    path.join(flagsDir, `${flag}.svg`));
}
for (const data of Object.values(demos) as unknown as TravellerPassportData[]) {
  for (const paletteId of Object.keys(PALETTES) as PaletteId[]) {
    const card = makeCardSnapshot(data.profile, calculateTravellerScore(data), undefined, paletteId);
    const folder = path.join(publicDir, "assets/share-cards", cardStorageDirectory(card));
    await fs.mkdir(folder, { recursive: true });
    const { fonts, artwork } = await loadCardAssets(async file => {
      const bytes = await fs.readFile(path.join(publicDir, file));
      return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    }, getCardClass(card).id, card.homeCountryCode);
    for (const theme of ["day", "night"] as const) {
      for (const format of Object.keys(CARD_DIMENSIONS) as CardFormat[]) {
        const file = path.join(folder, `${theme}-${format}.png`);
        try { await fs.access(file); continue; } catch { /* Generate missing versions once. */ }
        const png = new ImageResponse(shareCardArtwork({ ...card, theme }, format, artwork), {
          ...CARD_DIMENSIONS[format], fonts,
        });
        await fs.writeFile(file, Buffer.from(await png.arrayBuffer()));
        console.log(`Prepared ${data.profile.username} ${paletteId} ${theme} ${format}`);
      }
    }
  }
}
}
void main().catch(error => { console.error(error); process.exitCode = 1; });
