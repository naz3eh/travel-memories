import { describe, it, expect } from "vitest";
import { cardImagePath, cardSharePath, makeCardSnapshot, readCardSnapshot } from "./share-card";
import { DEMO_SAM_DATA } from "./demo-data";
import { calculateTravellerScore } from "./scoring";
describe("shared time-of-day cards", () => {
  it("keeps a chosen night sky through a copied link and every downloaded size", () => {
    const card = makeCardSnapshot(DEMO_SAM_DATA.profile, calculateTravellerScore(DEMO_SAM_DATA), "night");
    const url = new URL(cardSharePath(card), "https://example.com");
    const restored = readCardSnapshot(card.username, Object.fromEntries(url.searchParams));
    expect(restored?.theme).toBe("night");
    for (const format of ["og", "square", "story"] as const) expect(new URL(cardImagePath(restored!, format), url).searchParams.get("theme")).toBe("night");
  });
});
