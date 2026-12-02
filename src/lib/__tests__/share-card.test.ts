import { describe, expect, it } from "vitest";
import { DEMO_MAYA_DATA } from "@/lib/demo-data";
import { calculateTravellerScore } from "@/lib/scoring";
import { COUNTRIES } from "@/lib/countries";
import { CARD_ART_VERSION, cardImagePath, cardSharePath, cardRevision, getCardClass, hasCurrentShareCardManifest, makeCardSnapshot, xShareIntent } from "@/lib/share-card";
import { isPositiveShareCardStat, shareCardHighlights, shareCardStats } from "@/lib/share-card-highlights";

describe("shareable Traveller Class cards", () => {
  const profile = { ...DEMO_MAYA_DATA.profile, username: "alex_a", displayName: "Alex & Jo" };
  const score = calculateTravellerScore(DEMO_MAYA_DATA);
  const card = makeCardSnapshot(profile, score);
  const url = new URL(cardSharePath(card), "https://example.com");

  it("exposes only the username (and optional theme), never stats in shared links", () => {
    expect(url.pathname).toBe("/card/alex_a");
    expect(url.search).toBe("");
    expect(cardSharePath({ ...card, theme: "night" })).toBe("/card/alex_a?theme=night");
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
    expect(shared.search).toBe("");
    expect(cardRevision(snapshot)).not.toBe(cardRevision({ ...snapshot, homeCountryCode: "ZZ" }));
  });

  it("versions stored files on country and score changes, not theme changes", () => {
    const owner = "00000000-0000-4000-8000-000000000001";
    const real = { ...card, storageOwner: owner };
    expect(cardImagePath(real)).toContain(`/share-cards/${owner}/${cardRevision(real)}/day-og.png`);
    expect(cardRevision({ ...real, homeCountryCode: "BH" })).not.toBe(cardRevision(real));
    expect(cardRevision({ ...real, points: real.points + 1 })).not.toBe(cardRevision(real));
    expect(cardRevision({ ...real, theme: "night" })).toBe(cardRevision(real));
    expect(new URL(cardSharePath(real), "https://example.com").search).toBe("");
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
    expect(hasCurrentShareCardManifest({ renderVersion: "v3" })).toBe(false);
    expect(hasCurrentShareCardManifest({ renderVersion: CARD_ART_VERSION })).toBe(true);
    expect(hasCurrentShareCardManifest({ percentiles: { homePct: 100, worldPct: 100 } })).toBe(false);
  });

  it("passes the whole card link as one X intent parameter", () => {
    const intent = new URL(xShareIntent(url.href));
    expect(intent.host).toBe("twitter.com");
    expect([...intent.searchParams.entries()]).toEqual([["url", url.href]]);
  });
});
