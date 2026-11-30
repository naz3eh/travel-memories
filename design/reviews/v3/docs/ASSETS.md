# V3 asset ledger

New Higgsfield jobs: **0**. Cumulative successful jobs: **0**. Cumulative generation spend: **$0**, unchanged under the $8 cap. No paid service, top-up, API or domain was purchased.

## Earth

- Source: [NASA Blue Marble Next Generation, base topography/bathymetry](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography-bathymetry/).
- Exact source: [July 2004, 5400×2700 JPEG](https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-topography-bathymetry/july/world.topo.bathy.200407.3x5400x2700.jpg).
- Credit: NASA Earth Observatory / Blue Marble Next Generation. The published NASA texture has no third-party copyright restriction on its source page. NASA-created media are generally not subject to copyright in the United States; use follows [NASA’s images/media guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/), with acknowledgement and no endorsement claim. No NASA insignia, logo or identifier is used.
- Changes: resized to 2048×1024 JPEG and 1024×512 WebP; an original still render, lighting and route overlay were made from that source. Original three.js geometry, atmosphere and routes. No Flighty imagery/assets.
- The old `eoimages.gsfc.nasa.gov` download stalled; the current official `assets.science.nasa.gov` URL above worked. The Wikimedia/three.js-example alternatives investigated were **not** used.

## Reference stamp photographs

These are public reference examples, not the fictional Sam’s official records. Originals downloaded for preparing crops remain outside the repository; the review includes only the described derivatives, plus the already-preserved Brazil reference.

| Asset | Credit / source / licence | Treatment |
|---|---|---|
| Japan entry/exit reference | Shujenchang, [Japan entry and exit stamps](https://commons.wikimedia.org/wiki/File:Japan_entry_and_exit_stamps.jpg), author’s public-domain dedication | Cropped to the dated stamp areas only. Landing-permission serial/QR sections and surrounding passport data excluded. Entry 4 Jul 2012 and exit 6 Jul 2012 stay together in the book. A separate exit crop appears in the hero. Converted to WebP. |
| Tangier port reference | Czerwonypaladyn99, [TANGER-PORT 1](https://commons.wikimedia.org/wiki/File:TANGER-PORT_1.png), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | Converted to WebP; shown as a historical reference stamp, not a travel claim. Website credit is available here from the footer. Not used in downloadable cards, avoiding an attribution burden on a card’s recipient. |
| Brazil exit reference | Monocletophat, [Brazil exit passport stamp](https://commons.wikimedia.org/wiki/File:Brazil_exit_passport_stamp.png), existing V1/V2 ledger reports public domain/CC0 via mirror; original licence must still be verified before production | Preserved historical reference photo, 24 Jul 2012; no portrait, name, passport number or MRZ visible. Appears once on the landing. Not used in V3 downloadable cards. |

V3 card backdrops use the public-domain Japan crops plus original illustrated art, not Tangier’s CC-BY photo. Real product exports must use the traveller’s consented, privacy-reviewed derivatives and never expose originals, identity fields or barcodes.

## Type

Fraunces, Manrope, IBM Plex Mono, Public Sans, Space Mono, Bricolage Grotesque, Inter and JetBrains Mono are from [Google Fonts](https://fonts.google.com/), under the SIL Open Font License. Special Elite is also from Google Fonts, under Apache 2.0. Licences are bundled in `assets/licenses`. WOFF2 files are self-hosted; Fraunces italic, Manrope, Public Sans and Inter use variable axes/weights. Other selected styles are static. Lining score numerals use Manrope.

## Libraries and original art

- [three.js](https://threejs.org/), pinned 0.180.0, MIT. Local build copies browser modules; licence included. No paid rendering service.
- [StPageFlip](https://github.com/Nodlik/StPageFlip), pinned 2.0.7, MIT. Used for the interactive page curl; licence included. Narrowly checked local build patches cancel its render loop, remove resize listeners on destroy and position the Previous turn at the actual book corner. Upstream 2.0.7 leaves its RAF loop running, and its fixed x=10 Previous target fails the corner-only gate for portrait pages. Node regression checks exercise the real library corner gate and render-loop cancellation.
- Original supplied twelve-stamp kit: V3 derivatives clearly marked ILLUSTRATED, with the former / TM label removed, no government seals, coats of arms or official security marks. Parameter/motion spec remains in the preserved kit.
- Twelve original V2 mascot studies are reused. Faces were added to Window Seat and Globetrotter; all use the same circular sky backdrop, ink line and soft blush language.
- Paper grain and the generic globe-line cover illustration are original. The plain text wordmark uses the licensed typefaces below; no `tm` badge remains. The generic cover explicitly says it is not a travel document and does not imitate any country’s passport.
- Flighty landing and [Flighty Passport](https://flighty.com/passport) were studied for hierarchy, pacing and personal-keepsake framing only. No Flighty screenshot, texture, shader, illustration, layout or copy is embedded in product assets or exports. Working research captures are outside the repository.

The sample `travelmemories.com/@sam` address is mock copy, not a purchased domain or real profile. Percentiles, scores, rarity distributions and leaderboard people are demo values.

- The selected header replaces the former static italic face with the full [official variable Fraunces italic source](https://raw.githubusercontent.com/google/fonts/main/ofl/fraunces/Fraunces-Italic%5BSOFT%2CWONK%2Copsz%2Cwght%5D.ttf), compressed locally to WOFF2 with FontTools, under the existing OFL licence. Axes are genuinely present: wght 100–900, opsz 9–144, SOFT 0–100, WONK 0–1. Wordmarks use wght 500 / opsz 24 / SOFT 100 / WONK 0. Bricolage, Manrope and IBM Plex Mono reuse the documented licensed fonts.
