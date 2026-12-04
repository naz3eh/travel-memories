import { describe, it, expect } from "vitest";
import { cardImagePath, makeCardSnapshot } from "./share-card";
import { DEMO_SAM_DATA } from "./demo-data";
import { calculateTravellerScore } from "./scoring";
describe("shared time-of-day cards", () => {
  it("keeps a chosen night sky on every downloaded size", () => {
    const card = makeCardSnapshot(DEMO_SAM_DATA.profile, calculateTravellerScore(DEMO_SAM_DATA), "night", "c");
    for (const format of ["og", "square", "story"] as const) expect(cardImagePath(card, format)).toContain(`/night-${format}.png`);
  });
});
