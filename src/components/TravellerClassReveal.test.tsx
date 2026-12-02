import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { DEMO_SAM_DATA } from "@/lib/demo-data";
import { calculateTravellerScore } from "@/lib/scoring";
import { TravellerClassReveal } from "./TravellerClassReveal";

it("omits zero-value travel slides and the removed formula panel", () => {
  const emptyPassport = {
    ...DEMO_SAM_DATA,
    visitedCountries: [],
    stamps: [],
    memories: [],
    legs: [],
    landBorders: [],
  };
  const markup = renderToStaticMarkup(
    <TravellerClassReveal profile={emptyPassport.profile} score={calculateTravellerScore(emptyPassport)} />,
  );

  expect(markup).toContain("SLIDE 1 OF 2");
  expect(markup).not.toContain("MILES & BORDERS");
  expect(markup).not.toContain("TRANSPARENT SCORE FORMULA");
  expect(markup).not.toContain("Rarity dataset");
});
