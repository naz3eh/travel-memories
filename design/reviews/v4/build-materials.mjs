// Build once, check in the compressed results: no map/build dependencies at runtime.
// npm install at the repo root and in this review, then node build-materials.mjs.
import { geoEquirectangular, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import { createRequire } from 'node:module';
import fs from 'node:fs';
const root = new URL('.', import.meta.url);
const require = createRequire(new URL('../../../package.json', root));
const sharp = require('sharp');
const output = new URL('../../../public/assets/v4/', root);
fs.mkdirSync(output, { recursive:true });
const topology = JSON.parse(fs.readFileSync(new URL('../v2/assets/world.json', root)));
const land = feature(topology, topology.objects.land || topology.objects.countries);
const projection = geoEquirectangular().scale(2048/(2*Math.PI)).translate([1024,512]);
const grain = await sharp(new URL('assets/crinkle.webp',root).pathname).resize(2048,1024).toBuffer();
for (const time of ['day','night']) {
  const night = time === 'night';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="2048" height="1024"><defs><linearGradient id="pigment" x2="1" y2="1"><stop stop-color="${night?'#bdc7be':'#e8d5b2'}"/><stop offset=".5" stop-color="${night?'#a3b0aa':'#d4bc90'}"/><stop offset="1" stop-color="${night?'#7d9399':'#b9a06f'}"/></linearGradient></defs><path fill="${night?'#486a79':'#8caaa4'}" d="M0 0H2048V1024H0Z"/><path d="${geoPath(projection)(land)}" fill="url(#pigment)" stroke="${night?'#657b80':'#b9a06f'}" stroke-width="1" stroke-linejoin="round"/></svg>`;
  await sharp(Buffer.from(svg)).composite([{ input:grain, blend:'soft-light' }]).webp({quality:83}).toFile(new URL(`world-${time}.webp`,output).pathname);
  fs.copyFileSync(new URL(`assets/cloud-${time}.svg`,root), new URL(`cloud-${time}.svg`,output));
  await sharp(new URL(`assets/atlas-${time}.svg`,root).pathname).webp({quality:88}).toFile(new URL(`atlas-${time}.webp`,output).pathname);
  const base = fs.readFileSync(new URL(`assets/globe-${time}.svg`,root),'utf8').replace(/<g id="atlas-routes">[\s\S]*?<\/g>/,'');
  // Pre-render SVG filters off the critical path (especially on mobile).
  await sharp(new URL(`assets/globe-${time}.svg`,root).pathname).webp({quality:88}).toFile(new URL(`globe-${time}.webp`,output).pathname);
  await sharp(Buffer.from(base)).webp({quality:88}).toFile(new URL(`globe-base-${time}.webp`,output).pathname);
}
fs.copyFileSync(new URL('assets/crinkle.webp',root),new URL('crinkle.webp',output));
// OG's image renderer supports PNG, not WebP. Small relief tile, same source.
await sharp(new URL('assets/crinkle.webp',root).pathname).resize(512,512).png().toFile(new URL('crinkle.png',output).pathname);
console.log('Painted day/night materials and shared relief exported to public/assets/v4.');
