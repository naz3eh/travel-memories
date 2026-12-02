import { describe, expect, it } from "vitest";
import { DEMO_MAYA_DATA, DEMO_SAM_DATA } from "../demo-data";
import { calculateTravellerScore, getCabinTier, TRAVELLER_CLASSES } from "../scoring";
import type { TravellerPassportData } from "../types";

describe("Traveller Score & Class engine", () => {
  it("explains the Fledgling fallback in plain language", () => {
    expect(TRAVELLER_CLASSES.find((travellerClass) => travellerClass.id === "fledgling")?.rule)
      .toBe("Fewer than 3 countries outside your home country, when no other class qualifies.");
  });

  it("evaluates @demo (Sam) as Business class, The Ink Collector", () => {
    const result = calculateTravellerScore(DEMO_SAM_DATA, new Date("2025-11-30T00:00:00Z"));
    expect(result.visitedCount).toBe(26);
    expect(result.continentsCount).toBe(5);
    expect(result.stampedCountriesCount).toBe(18);
    expect(result.tier).toBe("Business");
    expect(result.travellerClass.id).toBe("ink-collector");
    expect(result.total).toBeGreaterThanOrEqual(1000);
    expect(result.total).toBeLessThan(1500);
    expect(result.rarestCountry?.code).toBe("BT");
  });

  it("evaluates @maya as The Long Hauler", () => {
    const result = calculateTravellerScore(DEMO_MAYA_DATA, new Date("2025-11-30T00:00:00Z"));
    expect(result.visitedCount).toBe(31);
    expect(result.continentsCount).toBe(6);
    expect(result.travellerClass.id).toBe("long-hauler");
  });

  it("excludes transit countries and respects countTerritories toggle", () => {
    const base: TravellerPassportData = {
      profile: {
        ...DEMO_SAM_DATA.profile,
        homeCountryCode: "US",
        countTerritories: false,
      },
      visitedCountries: [
        { countryCode: "US", status: "visited" },
        { countryCode: "FR", status: "visited" },
        { countryCode: "DE", status: "transit" },
        { countryCode: "HK", status: "visited" }, // territory
      ],
      stamps: [],
      memories: [],
      legs: [],
      landBorders: [],
    };

    const withoutTerritories = calculateTravellerScore(base);
    expect(withoutTerritories.visitedCount).toBe(2); // US + FR only
    expect(withoutTerritories.travellerClass.id).toBe("fledgling");

    const withTerritories = calculateTravellerScore({
      ...base,
      profile: { ...base.profile, countTerritories: true },
    });
    expect(withTerritories.visitedCount).toBe(3); // US + FR + HK
  });

  it("assigns The Wanderer when 25+ countries span fewer than 4 continents and no specialist triggers", () => {
    const euroCountries = [
      "FR", "DE", "IT", "ES", "PT", "NL", "BE", "AT", "CH", "CZ",
      "PL", "HU", "GR", "HR", "SE", "NO", "DK", "FI", "IE", "GB",
      "RO", "BG", "RS", "SK", "SI", "EE",
    ];
    const data: TravellerPassportData = {
      profile: { ...DEMO_SAM_DATA.profile, homeCountryCode: "FR" },
      visitedCountries: euroCountries.map((c) => ({ countryCode: c, status: "visited" })),
      stamps: [],
      memories: [],
      legs: [],
      landBorders: [],
    };

    const result = calculateTravellerScore(data);
    expect(result.visitedCount).toBe(26);
    expect(result.continentsCount).toBe(1);
    expect(result.travellerClass.id).toBe("wanderer");
  });

  it("unlocks secret Orbit tier at 8000+ points across all 7 continents", () => {
    expect(getCabinTier(8200, 7).tier).toBe("Orbit");
    expect(getCabinTier(8200, 6).tier).toBe("Private Jet");
  });

  it("does not award Ink points for photo-free real stamps", () => {
    const data: TravellerPassportData = {
      profile: { ...DEMO_SAM_DATA.profile, homeCountryCode: "US" },
      visitedCountries: [
        { countryCode: "US", status: "visited" },
        { countryCode: "JP", status: "visited" },
      ],
      stamps: [{ id: "no-photo", countryCode: "JP", kind: "real", direction: "entry", portOfEntry: "NRT" }],
      memories: [],
      legs: [],
      landBorders: [],
    };
    const result = calculateTravellerScore(data);
    expect(result.inkPoints).toBe(0);
    expect(result.stampedCountriesCount).toBe(0);
  });

  it("does not count one-way short-haul flights as round trips for The Weekend Escapist", () => {
    const oneWays = Array.from({ length: 16 }, (_, i) => ({
      id: `ow-${i}`,
      mode: "flight" as const,
      originCode: "LHR",
      destinationCode: "CDG",
      distanceKm: 344,
      departureDate: `2025-${String((i % 10) + 1).padStart(2, "0")}-05`,
      source: "manual" as const,
    }));
    const data: TravellerPassportData = {
      profile: { ...DEMO_SAM_DATA.profile, homeCountryCode: "GB" },
      visitedCountries: [
        { countryCode: "GB", status: "visited" },
        { countryCode: "FR", status: "visited" },
        { countryCode: "DE", status: "visited" },
        { countryCode: "IT", status: "visited" },
      ],
      stamps: [],
      memories: [],
      legs: oneWays,
      landBorders: [],
    };
    const result = calculateTravellerScore(data, new Date("2025-11-30T00:00:00Z"));
    expect(result.travellerClass.id).not.toBe("weekend-escapist");
  });
});
