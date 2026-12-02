import { expect, it } from "vitest";
import { countryPercentileMatches } from "../../../scripts/qa-country-percentile.mjs";

it.each([
  ["top 15% in georgia : top 50% worldwide", "Georgia"],
  ["top 50% in jordan : top 2% worldwide", "Jordan"],
  ["Top 50% in Cote d'Ivoire - Top 1% worldwide", "Côte d’Ivoire"],
  ["Top 25% in lraq - Top 49% worldwide", "Iraq"],
  ["Top 50% in Sao Tomé and Principe | Top 1% worldwide", "São Tomé and Príncipe"],
  ["Top 50% in Turkiye ; Top 2% worldwide", "Türkiye"],
])("matches saved or normalized share OCR %s", (reading, country) => {
  expect(countryPercentileMatches(reading, country, true)).toBe(true);
});

it("does not accept a different country or merely the worldwide percentile", () => {
  expect(countryPercentileMatches("Top 50% in Guinea-Bissau - Top 1% worldwide", "Guinea", true)).toBe(false);
  expect(countryPercentileMatches("Top 50% worldwide", "Guinea", true)).toBe(false);
});

it("only tolerates a substituted separator for OCR, not DOM text", () => {
  expect(countryPercentileMatches("Top 15% in Georgia · Top 50% worldwide", "Georgia")).toBe(true);
  expect(countryPercentileMatches("Top 15% in Georgia : Top 50% worldwide", "Georgia")).toBe(false);
});
