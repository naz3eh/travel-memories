import { getCountryByCode } from "./countries";

/**
 * Curated V3 illustrated stamp SVGs copied from design/reviews/v3/assets/stamps.
 * All original travel art; zero official government seals or coats of arms.
 */
export const CURATED_STAMP_ASSETS: Record<string, string> = {
  JP: "/assets/stamps/01-japan.svg",
  PT: "/assets/stamps/02-portugal.svg",
  NP: "/assets/stamps/03-nepal.svg",
  MA: "/assets/stamps/04-morocco.svg",
  IS: "/assets/stamps/05-iceland.svg",
  SG: "/assets/stamps/06-singapore.svg",
  ID: "/assets/stamps/07-indonesia.svg",
  IT: "/assets/stamps/08-italy.svg",
  PE: "/assets/stamps/09-peru.svg",
  NO: "/assets/stamps/10-norway.svg",
  KE: "/assets/stamps/11-kenya.svg",
  TR: "/assets/stamps/12-turkiye.svg",
};

const INK_PALETTE = [
  "#A93B32", // stamp crimson
  "#71363F", // oxblood ink
  "#6A3A43", // warm visa plum
  "#2E6650", // customs pine
  "#8C4A2F", // terracotta
  "#70503E", // cocoa ink
];

type StampShape = "circle" | "rectangle" | "rounded" | "oval" | "hexagon" | "triangle";
const SHAPES: StampShape[] = [
  "circle",
  "rectangle",
  "rounded",
  "oval",
  "hexagon",
  "triangle",
];

function hashCode(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatStampDate(dateStr?: string, yearOnly?: number): string {
  if (dateStr) {
    const d = new Date(dateStr + "T00:00:00Z");
    if (!Number.isNaN(d.getTime())) {
      const months = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
      const dd = String(d.getUTCDate()).padStart(2, "0");
      return `${dd} ${months[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
    }
  }
  if (yearOnly) return `${yearOnly}`;
  return "KEEPSAKE";
}

/**
 * Generates an original procedural SVG ink stamp data URL for any ISO country code.
 * Never replicates real government seals, emblems, or official document markings.
 */
export function generateOriginalStampSvg(params: {
  countryCode: string;
  portOfEntry?: string;
  date?: string;
  yearOnly?: number;
  direction?: "entry" | "exit" | "both";
  inkColor?: string;
}): string {
  const code = params.countryCode.toUpperCase();
  const country = getCountryByCode(code);
  const name = (country?.name ?? code).toUpperCase();
  const port = (params.portOfEntry || country?.defaultPort || code).toUpperCase().slice(0, 12);
  const dateLabel = formatStampDate(params.date, params.yearOnly);
  const directionLabel =
    params.direction === "exit"
      ? "DEPARTURE ←"
      : params.direction === "both"
        ? "↔ JOURNEY"
        : "→ ARRIVAL";

  const seed = hashCode(`${code}-${port}`);
  const color = params.inkColor || INK_PALETTE[seed % INK_PALETTE.length];
  const shape = SHAPES[seed % SHAPES.length];
  const tilt = ((seed % 7) - 3) * 1.1;

  let frameSvg = "";
  if (shape === "circle") {
    frameSvg = `
      <circle cx="120" cy="120" r="102" fill="none" stroke="${color}" stroke-width="4" stroke-dasharray="14 3 6 2"/>
      <circle cx="120" cy="120" r="90" fill="none" stroke="${color}" stroke-width="1.5"/>
    `;
  } else if (shape === "oval") {
    frameSvg = `
      <ellipse cx="120" cy="120" rx="108" ry="80" fill="none" stroke="${color}" stroke-width="4"/>
      <ellipse cx="120" cy="120" rx="97" ry="69" fill="none" stroke="${color}" stroke-width="1.5" stroke-dasharray="6 3"/>
    `;
  } else if (shape === "hexagon") {
    frameSvg = `
      <polygon points="120,16 210,68 210,172 120,224 30,172 30,68" fill="none" stroke="${color}" stroke-width="4"/>
      <polygon points="120,28 198,74 198,166 120,212 42,166 42,74" fill="none" stroke="${color}" stroke-width="1.4"/>
    `;
  } else if (shape === "triangle") {
    frameSvg = `
      <polygon points="120,18 224,202 16,202" fill="none" stroke="${color}" stroke-width="4" stroke-linejoin="round"/>
      <polygon points="120,34 206,190 34,190" fill="none" stroke="${color}" stroke-width="1.4" stroke-linejoin="round"/>
    `;
  } else if (shape === "rounded") {
    frameSvg = `
      <rect x="16" y="38" width="208" height="164" rx="26" fill="none" stroke="${color}" stroke-width="4"/>
      <rect x="26" y="48" width="188" height="144" rx="18" fill="none" stroke="${color}" stroke-width="1.5" stroke-dasharray="8 3"/>
    `;
  } else {
    frameSvg = `
      <rect x="16" y="42" width="208" height="156" rx="4" fill="none" stroke="${color}" stroke-width="4"/>
      <rect x="25" y="51" width="190" height="138" rx="2" fill="none" stroke="${color}" stroke-width="1.5"/>
    `;
  }

  const nameFontSize = name.length > 14 ? 14 : name.length > 10 ? 17 : 21;
  const centerY = shape === "triangle" ? 132 : 120;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" width="240" height="240">
  <g transform="rotate(${tilt.toFixed(1)} 120 120)" opacity="0.9">
    ${frameSvg}
    <text x="120" y="${centerY - 34}" text-anchor="middle" fill="${color}" font-family="monospace" font-size="10" letter-spacing="2.2">${escapeXml(directionLabel)}</text>
    <text x="120" y="${centerY - 4}" text-anchor="middle" fill="${color}" font-family="Georgia, serif" font-weight="700" font-size="${nameFontSize}" letter-spacing="1.2">${escapeXml(name.slice(0, 18))}</text>
    <line x1="56" y1="${centerY + 10}" x2="184" y2="${centerY + 10}" stroke="${color}" stroke-width="1.2" opacity="0.7"/>
    <text x="120" y="${centerY + 29}" text-anchor="middle" fill="${color}" font-family="monospace" font-size="12" font-weight="700" letter-spacing="1.8">${escapeXml(dateLabel)}</text>
    <text x="120" y="${centerY + 48}" text-anchor="middle" fill="${color}" font-family="monospace" font-size="9.5" letter-spacing="2">${escapeXml(port)} · ILLUSTRATED</text>
  </g>
</svg>`;
}

export function getStampImageSrc(params: {
  countryCode: string;
  kind: "real" | "generated";
  redactedImageUrl?: string;
  portOfEntry?: string;
  date?: string;
  yearOnly?: number;
  direction?: "entry" | "exit" | "both";
  inkColor?: string;
}): string {
  if (params.kind === "real" && params.redactedImageUrl) {
    return params.redactedImageUrl;
  }
  const code = params.countryCode.toUpperCase();
  if (CURATED_STAMP_ASSETS[code] && !params.redactedImageUrl) {
    return CURATED_STAMP_ASSETS[code];
  }
  const svg = generateOriginalStampSvg({
    countryCode: code,
    portOfEntry: params.portOfEntry,
    date: params.date,
    yearOnly: params.yearOnly,
    direction: params.direction,
    inkColor: params.inkColor,
  });
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
