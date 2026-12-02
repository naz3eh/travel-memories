import { describe, expect, it } from "vitest";
import { DEMO_MAYA_DATA } from "@/lib/demo-data";
import { calculateTravellerScore } from "@/lib/scoring";
import { COUNTRIES } from "@/lib/countries";
import { cardImagePath, cardSharePath, cardRevision, getCardClass, makeCardSnapshot, xShareIntent } from "@/lib/share-card";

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

  it("passes the whole card link as one X intent parameter", () => {
    const intent = new URL(xShareIntent(url.href));
    expect(intent.host).toBe("twitter.com");
    expect([...intent.searchParams.entries()]).toEqual([["url", url.href]]);
  });
});
