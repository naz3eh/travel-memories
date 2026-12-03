// One-time offline build. Commit the compressed output; never run per request.
// Uses the existing review's public-domain Natural Earth source/dependencies.
// npm ci --prefix design/reviews/v4 && npx tsx scripts/build-palette-assets.ts
import fs from "node:fs/promises";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import sharp from "sharp";
import { PALETTES, getPalette, type PaletteId } from "../src/lib/palettes";

async function main() {
const scriptUrl = pathToFileURL(__filename);
const review = new URL("../design/reviews/v4/", scriptUrl);
const requireReview = createRequire(new URL("package.json", review));
const { geoEquirectangular, geoPath } = await import(pathToFileURL(requireReview.resolve("d3-geo")).href);
const { feature } = await import(pathToFileURL(requireReview.resolve("topojson-client")).href);
const topology = JSON.parse(await fs.readFile(new URL("../v2/assets/world.json", review), "utf8"));
const land = feature(topology, topology.objects.land || topology.objects.countries);
const projection = geoEquirectangular().scale(2048 / (2 * Math.PI)).translate([1024, 512]);
const landPath = geoPath(projection)(land);
const output = new URL("../public/assets/palettes/v1/", scriptUrl);
await fs.mkdir(output, { recursive: true });
const grain = await sharp(new URL("assets/crinkle.webp", review).pathname).resize(2048, 1024).toBuffer();

function shade(hex: string, amount: number) {
  return `#${hex.slice(1).match(/../g)!.map(part => {
    const c = parseInt(part, 16);
    return Math.round(amount < 0 ? c * (1 + amount) : c + (255 - c) * amount).toString(16).padStart(2, "0");
  }).join("")}`;
}

for (const id of Object.keys(PALETTES) as PaletteId[]) {
  for (const theme of ["day", "night"] as const) {
    const t = getPalette(id, theme), night = theme === "night";
    const substitutions: Record<string, string> = {
      // Ocean only: soft teal-grey. The land and rim remain warm, even at night.
      "#adc3ba": shade(t.globeOcean, .18), "#8caaa4": t.globeOcean, "#688a8a": shade(t.globeOcean, -.18),
      "#7999a4": shade(t.globeOcean, .2), "#4d697a": t.globeOcean, "#273b51": shade(t.globeOcean, -.2),
      "#e8d5b2": shade(t.globeLand, .12), "#d4bc90": t.globeLand, "#b9a06f": shade(t.globeLand, -.12),
      "#bec4b8": shade(t.globeLand, .12), "#909e9d": t.globeLand, "#677d88": shade(t.globeLand, -.18),
      "#cce8f3": t.coverFoil, "#fff7df": t.coverFoil, "#fff3ce": t.coverFoil,
      "#152b42": t.cover, "#0c2036": t.cover, "#c3e4f2": t.globeGlow,
      "#d8eff9": t.globeGlow, "#fff4d9": t.globeGlow, "#effaff": t.coverFoil,
      "#34443b": t.cover, "#403b3d": t.cover, "#e8dfba": t.globeLand,
      "#ffd8b6": t.accentText, "#9d4935": t.accentText, "#ffd8ac": t.coverFoil,
      "#fbe6be": t.coverFoil, "#faf0d5": t.coverFoil, "#f6bd8c": t.accentText,
      "#a6543c": t.accentText, "#fff3d4": t.coverFoil, "#fff7e3": t.coverFoil,
      // Atlas: water, warm land, and readable paper-backed labels.
      "#22394d": t.globeOcean, "#dce4d9": shade(t.globeOcean, .3),
      "#87999e": t.globeLand, "#c5bda4": t.globeLand,
      "#a6b2b5": shade(t.globeLand, .12), "#b4ab92": shade(t.globeLand, -.12),
      "#f6c49e": t.accentText, "#9b533e": t.accentText,
      "#fff5df": t.paper, "#182b40": t.paper, "#fff4de": t.paper,
      "#fff0d7": t.ink, "#344254": t.ink,
      // Torn paper clouds, not a blue-grey night cutout.
      "#616b85": t.paperWarm, "#7e879d": shade(t.paperWarm, .08), "#a4adc0": shade(t.paperWarm, .16),
      "#dec9b5": t.paperWarm, "#f0dfcb": t.paper, "#fff3e2": t.paperElevated,
      "#0d1427": t.cover, "#785a46": t.cover,
    };
    const recolor = (svg: string) => svg.replace(/#[0-9a-f]{6}\b/gi, value => substitutions[value.toLowerCase()] ?? value);
    let globe = recolor(await fs.readFile(new URL(`assets/globe-${theme}.svg`, review), "utf8"));
    // Pre-render the same luminous, feathered atmosphere for low-end devices.
    const haloStops = night
      ? `<stop offset=".77" stop-color="${t.globeGlow}" stop-opacity="0"/><stop offset=".83" stop-color="${t.globeGlow}" stop-opacity=".4"/><stop offset=".9" stop-color="${t.globeGlow}" stop-opacity=".12"/><stop offset="1" stop-color="${t.globeGlow}" stop-opacity="0"/>`
      : `<stop offset=".55" stop-color="${t.globeGlow}" stop-opacity="0"/><stop offset=".82" stop-color="${t.globeGlow}" stop-opacity=".14"/><stop offset="1" stop-color="${t.globeGlow}" stop-opacity="0"/>`;
    globe = globe.replace("<defs>", `<defs><radialGradient id="palette-halo">${haloStops}</radialGradient>`)
      .replace('<g clip-path="url(#sphere)">', '<circle cx="340" cy="327" r="327" fill="url(#palette-halo)"/><g clip-path="url(#sphere)">');
    const base = globe.replace(/<g id="atlas-routes">[\s\S]*?<\/g>/, "");
    for (const [kind, svg] of [["globe", globe], ["globe-base", base]] as const) {
      await sharp(Buffer.from(svg)).webp({ quality: 86 }).toFile(new URL(`${id}-${theme}-${kind}.webp`, output).pathname);
    }
    const atlas = recolor(await fs.readFile(new URL(`assets/atlas-${theme}.svg`, review), "utf8"));
    await sharp(Buffer.from(atlas)).webp({ quality: 88 }).toFile(new URL(`${id}-${theme}-atlas.webp`, output).pathname);
    const cloud = recolor(await fs.readFile(new URL(`assets/cloud-${theme}.svg`, review), "utf8"));
    await sharp(Buffer.from(cloud)).webp({ quality: 85 }).toFile(new URL(`${id}-${theme}-cloud.webp`, output).pathname);
    const world = `<svg xmlns="http://www.w3.org/2000/svg" width="2048" height="1024"><defs><linearGradient id="land" x2="1" y2="1"><stop stop-color="${shade(t.globeLand, .12)}"/><stop offset=".5" stop-color="${t.globeLand}"/><stop offset="1" stop-color="${shade(t.globeLand, -.12)}"/></linearGradient></defs><path fill="${t.globeOcean}" d="M0 0H2048V1024H0Z"/><path d="${landPath}" fill="url(#land)" stroke="${shade(t.globeLand, -.12)}" stroke-width="1" stroke-linejoin="round"/></svg>`;
    await sharp(Buffer.from(world)).composite([{ input: grain, blend: "soft-light" }]).webp({ quality: 83 })
      .toFile(new URL(`${id}-${theme}-world.webp`, output).pathname);
  }
}
console.log("Compressed palette day/night materials built; preserved design studies untouched.");
}
void main().catch(error => { console.error(error); process.exitCode = 1; });
