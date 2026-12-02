import type { TimeTheme } from "./time-theme";

export type PaletteId = "a" | "b" | "c";
export type PaletteTokens = {
  paper: string; paperElevated: string; paperWarm: string; paperStage: string;
  ink: string; muted: string; rule: string;
  accent: string; accentHover: string; accentText: string; buttonInk: string;
  cover: string; coverFoil: string;
  skyTop: string; skyMiddle: string; skyHorizon: string;
  globeOcean: string; globeLand: string; globeGlow: string;
};

// One source for CSS, three.js and the browser/Satori share-card renderer.
// The only cool pigment is water. Text, leather, paper and sky stay warm.
export const PALETTES: Record<PaletteId, Record<TimeTheme, PaletteTokens>> = {
  a: {
    day: {
      paper: "#f8f0e3", paperElevated: "#fffaf2", paperWarm: "#efdfcb", paperStage: "#e4d1ba",
      ink: "#382622", muted: "#6b5047", rule: "#a58c7c",
      accent: "#7c293c", accentHover: "#632032", accentText: "#7c293c", buttonInk: "#fff6e9",
      cover: "#662536", coverFoil: "#f3d7a7",
      skyTop: "#e9d9c5", skyMiddle: "#edddce", skyHorizon: "#f4e7d3",
      globeOcean: "#829d96", globeLand: "#ddc49c", globeGlow: "#e5b48c",
    },
    night: {
      paper: "#241c19", paperElevated: "#322622", paperWarm: "#3c2c26", paperStage: "#1a1412",
      ink: "#fff0dd", muted: "#d1b7a5", rule: "#947c6b",
      accent: "#92384b", accentHover: "#7d2b3e", accentText: "#f0c39f", buttonInk: "#fff6e9",
      cover: "#54202e", coverFoil: "#f3d7a7",
      skyTop: "#241c19", skyMiddle: "#352822", skyHorizon: "#503c30",
      globeOcean: "#5c7a74", globeLand: "#c9ad89", globeGlow: "#edbc90",
    },
  },
  b: {
    day: {
      paper: "#fff0e5", paperElevated: "#fff9f2", paperWarm: "#f3d8c7", paperStage: "#eac9b8",
      ink: "#40262c", muted: "#6b4947", rule: "#ae8980",
      accent: "#a34730", accentHover: "#843721", accentText: "#913720", buttonInk: "#fff7ee",
      cover: "#8b3e2c", coverFoil: "#ffe3b7",
      skyTop: "#f3d5bf", skyMiddle: "#f0d4cb", skyHorizon: "#fbe9d8",
      globeOcean: "#8ca49a", globeLand: "#e4be98", globeGlow: "#eab197",
    },
    night: {
      paper: "#2b1c26", paperElevated: "#392632", paperWarm: "#462d39", paperStage: "#21151e",
      ink: "#fff0e2", muted: "#d9b9c0", rule: "#9d7b8a",
      accent: "#a34735", accentHover: "#893a2c", accentText: "#ffc5a1", buttonInk: "#fff7ee",
      cover: "#733728", coverFoil: "#ffe3b7",
      skyTop: "#2b1c26", skyMiddle: "#402838", skyHorizon: "#593446",
      globeOcean: "#64827a", globeLand: "#dbac91", globeGlow: "#f4b39b",
    },
  },
  c: {
    day: {
      paper: "#fbf3e5", paperElevated: "#fffaf0", paperWarm: "#f2dfc0", paperStage: "#e8d0ae",
      ink: "#3b2c22", muted: "#705544", rule: "#aa8b6c",
      accent: "#844412", accentHover: "#713c12", accentText: "#844412", buttonInk: "#fff8e9",
      cover: "#4c3026", coverFoil: "#f2ce84",
      skyTop: "#edddc8", skyMiddle: "#f0d8d0", skyHorizon: "#f8e7ca",
      globeOcean: "#8da59b", globeLand: "#e4c590", globeGlow: "#e7b767",
    },
    night: {
      paper: "#24201b", paperElevated: "#332c23", paperWarm: "#403327", paperStage: "#1a1713",
      ink: "#fff1d9", muted: "#d2bea2", rule: "#94816a",
      accent: "#94521f", accentHover: "#794018", accentText: "#f4cb87", buttonInk: "#fff8e9",
      cover: "#3d281f", coverFoil: "#f2ce84",
      skyTop: "#24201b", skyMiddle: "#352b22", skyHorizon: "#4f3b28",
      globeOcean: "#627f75", globeLand: "#d7b578", globeGlow: "#f1c576",
    },
  },
};

export function resolvePalette(value: unknown): PaletteId {
  return value === "b" || value === "c" ? value : "a";
}

export function getPalette(id: PaletteId, theme: TimeTheme): PaletteTokens {
  return PALETTES[id][theme];
}

export function getPreviewPalette(): PaletteId {
  return resolvePalette(typeof document === "undefined" ? null : document.documentElement.dataset.palette);
}

export const PALETTE_KEY = "tm_preview_palette_v1";

// Runs before paint alongside the time-of-day bootstrap. Session-only preview
// selection survives internal links without writing a profile or a cookie.
export const PALETTE_BOOTSTRAP = `(()=>{let p=new URLSearchParams(location.search).get('palette');try{if(p===null)p=sessionStorage.getItem('${PALETTE_KEY}')}catch{}p=(${resolvePalette.toString()})(p);document.documentElement.dataset.palette=p;try{sessionStorage.setItem('${PALETTE_KEY}',p)}catch{}})()`;

const cssNames: Record<keyof PaletteTokens, string> = {
  paper: "paper", paperElevated: "paper-elevated", paperWarm: "paper-warm", paperStage: "paper-stage",
  ink: "ink", muted: "muted", rule: "rule", accent: "coral", accentHover: "coral-hover",
  accentText: "accent-text", buttonInk: "button-ink", cover: "cover", coverFoil: "cover-foil",
  skyTop: "sky-top", skyMiddle: "sky-middle", skyHorizon: "sky-horizon",
  globeOcean: "globe-ocean", globeLand: "globe-land", globeGlow: "globe-glow",
};

export const PALETTE_STYLES = (Object.keys(PALETTES) as PaletteId[]).flatMap(id =>
  (["day", "night"] as const).map(theme => {
    const selector = `:root[data-palette="${id}"]${theme === "night" ? '[data-theme="night"]' : ':not([data-theme="night"])'}`;
    const fallback = id === "a" ? `,:root${theme === "night" ? '[data-theme="night"]' : ':not([data-theme="night"])'}` : "";
    const tokens = getPalette(id, theme);
    // Ink impressions need light paper in either viewing mode. Reuse this
    // palette's AA-tested day inks, not Night UI ink on a light stamp leaf.
    const leaf = getPalette(id, "day");
    const asset = (kind: string) => `url("/assets/palettes/v1/${id}-${theme}-${kind}.webp")`;
    return `${selector}${fallback}{${(Object.keys(cssNames) as (keyof PaletteTokens)[]).map(key => `--${cssNames[key]}:${tokens[key]}`).join(";")};--visa-paper:${leaf.paper};--visa-ink:${leaf.ink};--visa-muted:${leaf.muted};--visa-rule:${leaf.rule};--globe-poster:${asset("globe")};--globe-base-poster:${asset("globe-base")};--atlas-image:${asset("atlas")};--cloud-image:${asset("cloud")}}`;
  }),
).join("\n");
