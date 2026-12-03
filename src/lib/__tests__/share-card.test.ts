import React from "react";
import { describe, expect, it } from "vitest";
import { DEMO_MAYA_DATA } from "@/lib/demo-data";
import { calculateTravellerScore, TRAVELLER_CLASSES } from "@/lib/scoring";
import { COUNTRIES } from "@/lib/countries";
import { PALETTES, type PaletteId } from "@/lib/palettes";
import { CARD_ART_VERSION, cardImagePath, cardSharePath, cardRevision, getCardClass, hasCurrentShareCardManifest, makeCardSnapshot, xShareIntent } from "@/lib/share-card";
import { shareCardArtwork } from "@/lib/share-card-artwork";
import { isPositiveShareCardStat, shareCardHighlights, shareCardStats } from "@/lib/share-card-highlights";

function findImage(node: unknown, alt: string): React.ReactElement<{ src?: string; alt?: string }> | null {
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findImage(child, alt);
      if (found) return found;
    }
    return null;
  }
  if (!React.isValidElement<{ src?: string; alt?: string; children?: React.ReactNode }>(node)) return null;
  if (node.type === "img" && node.props.alt === alt) return node;
  return findImage(node.props.children, alt);
}

function collectText(node: unknown): string[] {
  if (typeof node === "string" || typeof node === "number") return [String(node)];
  if (Array.isArray(node)) return node.flatMap(collectText);
  if (!React.isValidElement<{ children?: React.ReactNode }>(node)) return [];
  return collectText(node.props.children);
}

function collectFontSizes(node: unknown): number[] {
  if (Array.isArray(node)) return node.flatMap(collectFontSizes);
  if (!React.isValidElement<{ style?: React.CSSProperties; children?: React.ReactNode }>(node)) return [];
  const size = typeof node.props.style?.fontSize === "number" ? [node.props.style.fontSize] : [];
  return [...size, ...collectFontSizes(node.props.children)];
}

function collectStyles(node: unknown): React.CSSProperties[] {
  if (Array.isArray(node)) return node.flatMap(collectStyles);
  if (!React.isValidElement<{ style?: React.CSSProperties; children?: React.ReactNode }>(node)) return [];
  return [...(node.props.style ? [node.props.style] : []), ...collectStyles(node.props.children)];
}

describe("shareable Traveller Class cards", () => {
  const profile = { ...DEMO_MAYA_DATA.profile, username: "alex_a", displayName: "Alex & Jo" };
  const score = calculateTravellerScore(DEMO_MAYA_DATA);
  const card = makeCardSnapshot(profile, score);
  const url = new URL(cardSharePath(card), "https://example.com");

  it("uses the canonical card path and only palette/theme query options", () => {
    expect(url.pathname).toBe("/@alex_a/card");
    expect([...url.searchParams.entries()]).toEqual([["palette", "c"]]);
    expect(cardSharePath({ ...card, theme: "night" })).toBe("/@alex_a/card?palette=c&theme=night");
    expect(getCardClass(card).name).toBe(score.travellerClass.name);
  });

  it("uses stored immutable URLs for every supported export", () => {
    const image = new URL(cardImagePath(card), url);
    const story = new URL(cardImagePath(card, "story"), url);
    expect(image.pathname).toBe(`/assets/share-cards/demo/${cardRevision(card)}/day-og.png`);
    expect(story.pathname).toBe(`/assets/share-cards/demo/${cardRevision(card)}/day-story.png`);
    expect(image.search).toBe("");
  });

  it.each(COUNTRIES)("revisions change with $code, without leaking home countries in links", country => {
    const snapshot = makeCardSnapshot({ ...profile, homeCountryCode: country.code }, score);
    const shared = new URL(cardSharePath(snapshot), "https://example.com");
    expect([...shared.searchParams.keys()]).toEqual(["palette"]);
    expect(shared.searchParams.has("homeCountryCode")).toBe(false);
    expect(cardRevision(snapshot)).not.toBe(cardRevision({ ...snapshot, homeCountryCode: "ZZ" }));
  });

  it("versions stored files on country and score changes, not theme changes", () => {
    const owner = "00000000-0000-4000-8000-000000000001";
    const real = { ...card, storageOwner: owner };
    expect(cardImagePath(real)).toContain(`/share-cards/${owner}/${cardRevision(real)}/day-og.png`);
    expect(cardRevision({ ...real, homeCountryCode: "BH" })).not.toBe(cardRevision(real));
    expect(cardRevision({ ...real, points: real.points + 1 })).not.toBe(cardRevision(real));
    expect(cardRevision({ ...real, theme: "night" })).toBe(cardRevision(real));
    const shareUrl = new URL(cardSharePath(real), "https://example.com");
    expect(shareUrl.searchParams.get("palette")).toBe("c");
    expect(shareUrl.searchParams.has("countries")).toBe(false);
    expect(() => cardImagePath(real, "large" as never)).toThrow();
  });

  it("uses the published revision in its immutable image URL", () => {
    const owner = "00000000-0000-4000-8000-000000000001";
    const previousRevision = "a".repeat(64);
    expect(cardImagePath({ ...card, storageOwner: owner, publishedRevision: previousRevision }))
      .toContain(`/share-cards/${owner}/${previousRevision}/day-og.png`);
  });

  it("shows each eligible percentile independently and falls back only when none qualify", () => {
    const candidate = { ...card, homeCountryCode: "IN", countries: 3, continents: 2, stamps: 1, points: 100 };
    const percentiles = { homePct: 25, worldPct: 40, homeCohortSize: 100, worldCohortSize: 250 };
    expect(shareCardHighlights(candidate, percentiles)).toMatchObject({
      lines: ["Top 25% in India", "Top 40% worldwide"], includesHomePercentile: true, includesWorldPercentile: true,
    });
    expect(shareCardHighlights(candidate, { ...percentiles, homePct: 50, worldPct: 50, homeCohortSize: 100, worldCohortSize: 100 }).lines)
      .toEqual(["Top 50% in India", "Top 50% worldwide"]);
    expect(shareCardHighlights(candidate, { ...percentiles, homeCohortSize: 99 })).toMatchObject({
      lines: ["Top 40% worldwide"], includesHomePercentile: false, includesWorldPercentile: true,
    });
    expect(shareCardHighlights(candidate, { ...percentiles, worldCohortSize: 99 })).toMatchObject({
      lines: ["Top 25% in India"], includesHomePercentile: true, includesWorldPercentile: false,
    });
    expect(shareCardHighlights(candidate, { ...percentiles, homePct: 51 }).lines).toEqual([
      "Top 40% worldwide",
    ]);
    expect(shareCardHighlights(candidate, { ...percentiles, worldPct: 51 }).lines).toEqual([
      "Top 25% in India",
    ]);
    expect(shareCardHighlights(candidate, { ...percentiles, homeCohortSize: 99, worldCohortSize: 99 })).toMatchObject({
      lines: ["3 countries · 2 continents · 1 real stamp"], includesHomePercentile: false, includesWorldPercentile: false,
    });
  });

  it("omits zero-valued stats and has no fallback for an empty passport", () => {
    const empty = { ...card, countries: 0, continents: 0, stamps: 0, points: 0 };
    expect(shareCardStats(empty)).toEqual([]);
    expect(shareCardHighlights(empty, {
      homePct: 1, worldPct: 1, homeCohortSize: 100, worldCohortSize: 100,
    }).lines).toEqual([]);
  });

  it("does not print fractional, non-finite, negative, or unsafe stat values", () => {
    const invalid = { ...card, countries: 1.5, continents: Infinity, stamps: -1, points: NaN };
    expect(shareCardStats(invalid)).toEqual([]);
    expect([1.5, Infinity, -1, NaN, Number.MAX_SAFE_INTEGER + 1].every(isPositiveShareCardStat)).toBe(false);
  });

  it("rejects manifests from an older rendering version", () => {
    expect(hasCurrentShareCardManifest({ renderVersion: "v4" })).toBe(false);
    expect(hasCurrentShareCardManifest({ renderVersion: CARD_ART_VERSION })).toBe(true);
    expect(hasCurrentShareCardManifest({ percentiles: { homePct: 100, worldPct: 100 } })).toBe(false);
  });

  it("drafts class-specific X copy with real counts and keeps each link under 280 characters", () => {
    const cardUrl = url.href;
    const drafts = TRAVELLER_CLASSES.map(travellerClass => {
      const intent = new URL(xShareIntent({ ...card, classId: travellerClass.id, countries: 18, continents: 3 }, cardUrl));
      const text = intent.searchParams.get("text") ?? "";
      expect(intent.host).toBe("x.com");
      expect(intent.searchParams.get("url")).toBe(cardUrl);
      expect(text).toContain(travellerClass.name);
      expect(text).toContain("18 countries, 3 continents");
      expect(Array.from(`${text} ${cardUrl}`).length).toBeLessThanOrEqual(280);
      return text;
    });
    expect(new Set(drafts).size).toBe(TRAVELLER_CLASSES.length);
  });

  it("keeps the whole X draft within the weighted URL budget for long links", () => {
    const cardUrl = `https://example.com/${"x".repeat(600)}`;
    const intent = new URL(xShareIntent(card, cardUrl));
    const text = intent.searchParams.get("text") ?? "";

    expect(intent.searchParams.get("url")).toBe(cardUrl);
    expect(Array.from(text).length).toBeLessThanOrEqual(248);
    expect(Array.from(text).length + 24).toBeLessThanOrEqual(280);
  });

  it("warms embedded mascot SVG colors from the selected palette", () => {
    const color = (...parts: string[]) => `${String.fromCharCode(35)}${parts.join("")}`;
    const sourceInk = color("20", "2D", "48");
    const sourceSvg = `<svg xmlns="http://www.w3.org/2000/svg"><path fill="${sourceInk}" stroke="${color("CD", "62", "4D")}"/><rect fill="${color("DC", "EA", "F2")}"/><circle fill="${color("FC", "F8", "F2")}"/><circle fill="${color("E3", "A9", "9B")}"/></svg>`;
    const source = `data:image/svg+xml;base64,${btoa(sourceSvg)}`;
    const assets = {
      stampWatermarks: [source],
      realStamps: [source, source],
      paperGrain: "data:image/png;base64,",
      mascots: { [card.classId]: source },
    };

    for (const paletteId of Object.keys(PALETTES) as PaletteId[]) {
      for (const theme of ["day", "night"] as const) {
        for (const format of ["og", "square", "story"] as const) {
          const artwork = shareCardArtwork({ ...card, paletteId, theme }, format, assets);
          const mascot = findImage(artwork, getCardClass(card).name);
          expect(mascot).not.toBeNull();
          const encoded = mascot!.props.src!.split(",")[1];
          const svg = new TextDecoder().decode(Uint8Array.from(atob(encoded), character => character.charCodeAt(0)));
          expect(svg).toContain(PALETTES[paletteId][theme].ink);
          expect(svg).not.toContain(sourceInk);
        }
      }
    }
  });

  it("prints positive stats once alongside percentiles in readable wrapping rows", () => {
    const source = `data:image/svg+xml;base64,${btoa("<svg/>")}`;
    const assets = {
      stampWatermarks: [source],
      realStamps: [source, source],
      paperGrain: "data:image/png;base64,",
      mascots: { [card.classId]: source },
    };
    const candidate = { ...card, homeCountryCode: "IN", countries: 18, continents: 3, stamps: 4 };
    const percentiles = { homePct: 25, worldPct: 30, homeCohortSize: 100, worldCohortSize: 100 };

    for (const format of ["og", "square", "story"] as const) {
      const artwork = shareCardArtwork(candidate, format, assets, percentiles);
      const text = collectText(artwork).join(" ");
      expect(text.match(/\b18 countries\b/g) ?? []).toHaveLength(1);
      expect(text.match(/\b3 continents\b/g) ?? []).toHaveLength(1);
      expect(text.match(/\b4 real stamps\b/g) ?? []).toHaveLength(1);
      expect(text).toContain("Top 25% in India");
      expect(Math.min(...collectFontSizes(artwork))).toBeGreaterThanOrEqual(28);
      if (format === "story") expect(collectStyles(artwork).some(style => style.flexWrap === "wrap")).toBe(true);
    }

    const fallbackArtwork = shareCardArtwork(candidate, "story", assets);
    const fallbackText = collectText(fallbackArtwork).join(" ");
    expect(fallbackText.match(/\b18 countries\b/g) ?? []).toHaveLength(1);
    expect(fallbackText.match(/\b3 continents\b/g) ?? []).toHaveLength(1);
    expect(fallbackText.match(/\b4 real stamps\b/g) ?? []).toHaveLength(1);
    expect(fallbackText).not.toContain("Top 25%");
  });

  it("prints the site address with the handle on every format", () => {
    const source = `data:image/svg+xml;base64,${btoa("<svg/>")}`;
    const assets = { stampWatermarks: [source], realStamps: [source], paperGrain: "data:image/png;base64,", mascots: { [card.classId]: source } };
    for (const format of ["og", "square", "story"] as const) {
      expect(collectText(shareCardArtwork(card, format, assets))).toContain(`passport.naz3eh.com/@${card.username}`);
    }
  });

  it("links the X intent to the public domain", () => {
    const intent = new URL(xShareIntent(card, `https://passport.naz3eh.com${cardSharePath(card)}`));
    expect(new URL(intent.searchParams.get("url")!).host).toBe("passport.naz3eh.com");
  });
});
