import type { TimeTheme } from "./time-theme";

// Single released palette: cocoa & amber. The id stays in card snapshots and
// asset paths so stored share-card URLs keep resolving.
export type PaletteId = "c";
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

export function resolvePalette(_value: unknown): PaletteId {
  return "c";
}

export function getPalette(id: PaletteId, theme: TimeTheme): PaletteTokens {
  return PALETTES[id][theme];
}

export function getPreviewPalette(): PaletteId {
  return "c";
}

const cssNames: Record<keyof PaletteTokens, string> = {
  paper: "paper", paperElevated: "paper-elevated", paperWarm: "paper-warm", paperStage: "paper-stage",
  ink: "ink", muted: "muted", rule: "rule", accent: "coral", accentHover: "coral-hover",
  accentText: "accent-text", buttonInk: "button-ink", cover: "cover", coverFoil: "cover-foil",
  skyTop: "sky-top", skyMiddle: "sky-middle", skyHorizon: "sky-horizon",
  globeOcean: "globe-ocean", globeLand: "globe-land", globeGlow: "globe-glow",
};

export const PALETTE_STYLES = (["day", "night"] as const).map(theme => {
  const selector = `:root${theme === "night" ? '[data-theme="night"]' : ""}`;
  const tokens = getPalette("c", theme);
  // Ink impressions need light paper in either viewing mode. Reuse this
  // palette's AA-tested day inks, not Night UI ink on a light stamp leaf.
  const leaf = getPalette("c", "day");
  const asset = (kind: string) => `url("/assets/palettes/v1/c-${theme}-${kind}.webp")`;
  return `${selector}{${(Object.keys(cssNames) as (keyof PaletteTokens)[]).map(key => `--${cssNames[key]}:${tokens[key]}`).join(";")};--visa-paper:${leaf.paper};--visa-ink:${leaf.ink};--visa-muted:${leaf.muted};--visa-rule:${leaf.rule};--globe-poster:${asset("globe")};--globe-base-poster:${asset("globe-base")};--atlas-image:${asset("atlas")};--cloud-image:${asset("cloud")}}`;
}).join("\n");
