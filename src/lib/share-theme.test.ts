import { describe, it, expect } from "vitest";
import { cardImagePath, cardSharePath, makeCardSnapshot } from "./share-card";
import { DEMO_SAM_DATA } from "./demo-data";
import { calculateTravellerScore } from "./scoring";
describe("shared time-of-day cards", () => {
  it("keeps a chosen night sky through a copied link and every downloaded size", () => {
    const card = makeCardSnapshot(DEMO_SAM_DATA.profile, calculateTravellerScore(DEMO_SAM_DATA), "night", "c");
    const url = new URL(cardSharePath(card), "https://example.com");
    expect(url.searchParams.get("theme")).toBe("night");
    expect(url.searchParams.get("palette")).toBe("c");
    expect([...url.searchParams.keys()]).toEqual(["palette", "theme"]);
    for (const format of ["og", "square", "story"] as const) expect(cardImagePath(card, format)).toContain(`/night-${format}.png`);
  });
});
