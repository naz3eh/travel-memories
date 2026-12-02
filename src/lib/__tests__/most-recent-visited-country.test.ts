import { describe, expect, it } from "vitest";
import { getMostRecentVisitedCountryCode } from "../most-recent-visited-country";
import type { JourneyLeg, Stamp, VisitedCountry } from "../types";

const visited = (...entries: [string, number, VisitedCountry["status"]][]): VisitedCountry[] => entries.map(
  ([countryCode, visitYear, status]) => ({ countryCode, visitYear, status }),
);

const stamp = (countryCode: string, stampedDate: string): Stamp => ({
  id: `${countryCode}-${stampedDate}`,
  countryCode,
  kind: "real",
  direction: "entry",
  portOfEntry: "",
  stampedDate,
});

const flight = (destinationCountryCode: string, arrivalDate: string): JourneyLeg => ({
  id: `${destinationCountryCode}-${arrivalDate}`,
  mode: "flight",
  originCode: "AAA",
  destinationCode: "BBB",
  destinationCountryCode,
  distanceKm: 100,
  departureDate: arrivalDate,
  arrivalDate,
  source: "manual",
});

describe("getMostRecentVisitedCountryCode", () => {
  it("uses the latest dated stamp rather than the order countries were added", () => {
    expect(getMostRecentVisitedCountryCode(
      visited(["JP", 2022, "visited"], ["PT", 2024, "visited"]),
      [stamp("JP", "2025-02-14"), stamp("PT", "2024-06-02")],
      [],
    )).toBe("JP");
  });

  it("uses a later arrival in a visited country when no newer visit year exists", () => {
    expect(getMostRecentVisitedCountryCode(
      visited(["JP", 2024, "visited"], ["FR", 2024, "visited"]),
      [stamp("JP", "2024-03-02")],
      [flight("FR", "2024-11-19")],
    )).toBe("FR");
  });

  it("prefers a newer visit year and skips countries only marked as transit", () => {
    expect(getMostRecentVisitedCountryCode(
      visited(["JP", 2024, "visited"], ["PT", 2025, "visited"], ["GB", 2026, "transit"]),
      [stamp("JP", "2024-12-30")],
      [flight("GB", "2026-04-10")],
    )).toBe("PT");
  });

  it("returns no default without a visited country", () => {
    expect(getMostRecentVisitedCountryCode([], [], [])).toBe("");
    expect(getMostRecentVisitedCountryCode(visited(["GB", 2024, "transit"]), [], [])).toBe("");
  });
});
