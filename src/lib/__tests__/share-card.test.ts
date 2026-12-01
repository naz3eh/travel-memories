import { describe, expect, it } from "vitest";
import { DEMO_MAYA_DATA } from "@/lib/demo-data";
import { calculateTravellerScore } from "@/lib/scoring";
import { COUNTRIES } from "@/lib/countries";
import { cardImagePath, cardSharePath, getCardClass, makeCardSnapshot, readCardSnapshot, xShareIntent } from "@/lib/share-card";

describe("shareable Traveller Class cards", () => {
  const profile = { ...DEMO_MAYA_DATA.profile, username: "alex_a", displayName: "Alex & Jo" };
  const score = calculateTravellerScore(DEMO_MAYA_DATA);
  const card = makeCardSnapshot(profile, score);
  const url = new URL(cardSharePath(card), "https://example.com");
  const params = Object.fromEntries(url.searchParams);

  it("round-trips only preview fields without looking up a local passport", () => {
    expect(url.pathname).toBe("/card/alex_a");
    expect(Object.keys(params).sort()).toEqual(["class", "continents", "countries", "home", "name", "points", "stamps"]);
    const opened = readCardSnapshot("alex_a", params);
    expect(opened).toEqual(card);
    expect(getCardClass(opened!).name).toBe(score.travellerClass.name);
  });

  it("uses the same card data for the X image and PNG exports", () => {
    const image = new URL(cardImagePath(card), url);
    const story = new URL(cardImagePath(card, "story"), url);
    expect(image.pathname).toBe("/api/og");
    expect(image.searchParams.get("format")).toBe("og");
    expect(story.searchParams.get("format")).toBe("story");
    expect(image.searchParams.get("name")).toBe("Alex & Jo");
    expect(image.searchParams.get("tier")).toBe(score.tier);
    expect(image.searchParams.get("points")).toBe(String(score.total));
    expect(image.searchParams.get("home")).toBe(profile.homeCountryCode);
  });

  it.each(COUNTRIES)("round-trips real-user home country $code through both share links", country => {
    const snapshot = makeCardSnapshot({ ...profile, homeCountryCode: country.code }, score);
    const shared = new URL(cardSharePath(snapshot), "https://example.com");
    const reopened = readCardSnapshot(profile.username, Object.fromEntries(shared.searchParams));
    expect(reopened?.homeCountryCode).toBe(country.code);
    expect(new URL(cardImagePath(reopened!), shared).searchParams.get("home")).toBe(country.code);
  });

  it("still opens old share links without a saved home country", () => {
    const legacy = { ...params };
    delete legacy.home;
    expect(readCardSnapshot(profile.username, legacy)).toMatchObject({ username: profile.username, points: score.total });
  });

  it("opens a snapshot for a handle saved before onboarding limited its length", () => {
    const legacyHandle = "a".repeat(40);
    expect(readCardSnapshot(legacyHandle, params)?.username).toBe(legacyHandle);
  });

  it("passes the full unposted card link as one X intent parameter", () => {
    const intent = new URL(xShareIntent(url.href));
    expect(intent.host).toBe("twitter.com");
    expect(intent.pathname).toBe("/intent/tweet");
    expect([...intent.searchParams.entries()]).toEqual([["url", url.href]]);
  });

  it.each([
    { points: undefined },
    { points: "-1" },
    { continents: "8" },
    { stamps: ["1", "2"] },
    { class: "__proto__" },
    { name: "   " },
    { name: "a".repeat(41) },
    { home: "ZZ" },
    { home: ["IN", "GB"] },
  ])("rejects malformed snapshots: %o", (invalid) => {
    expect(readCardSnapshot("alex_a", { ...params, ...invalid })).toBeNull();
  });
});
