import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { getEligibleLandedCountriesForImport } from "../flight-countries";
import { flightCountryBackfillSql, planFlightCountryBackfill } from "../flight-country-backfill";
import { databaseGeneratedStampId } from "../flight-leg-id";
import { parseFlightCsv, prepareFlightImport } from "../importers";
import type { JourneyLeg } from "../types";

const uaeResident = "00000000-0000-4000-8000-000000000001";
const complete = "00000000-0000-4000-8000-000000000002";
const legs = prepareFlightImport(parseFlightCsv(
  readFileSync(new URL("./fixtures/flighty-frequent-flyer.csv", import.meta.url), "utf8")), []).unique;
// Everything this AE resident flew to, home excluded.
const all = getEligibleLandedCountriesForImport(legs, legs, "AE", []);
const visited = (codes: string[]) => codes.map(countryCode => ({ countryCode, status: "visited" as const }));
const layover: JourneyLeg[] = [
  { id: "a", mode: "flight", originCode: "JFK", destinationCode: "LHR", departureDate: "2024-05-01",
    arrivalDate: "2024-05-01", arrivalTime: "09:00", distanceKm: 0, source: "manual" },
  { id: "b", mode: "flight", originCode: "LHR", destinationCode: "CDG", departureDate: "2024-05-01",
    departureTime: "12:00", distanceKm: 0, source: "manual" },
];

describe("flight country backfill", () => {
  const plan = planFlightCountryBackfill([
    // Imported with home guessed as US: everything except the US was saved; a real US stamp exists.
    { profileId: uaeResident, username: "uae_resident", homeCountryCode: "AE", legs,
      visitedCountries: visited(all.filter(({ code }) => code !== "US").map(({ code }) => code)), stampCountries: ["US"] },
    { profileId: complete, username: "complete", homeCountryCode: "AE", legs, visitedCountries: visited(all.map(({ code }) => code)), stampCountries: [] },
    // Layover-only London is never added; Paris (FR) is a real arrival.
    { profileId: "00000000-0000-4000-8000-000000000003", username: "layover", homeCountryCode: "IN", legs: layover,
      visitedCountries: visited(["FR"]), stampCountries: [] },
  ]);

  it("lists only the missing non-layover countries, never home, per profile", () => {
    expect(plan).toEqual([{
      profileId: uaeResident, username: "uae_resident",
      countries: [{ ...all.find(({ code }) => code === "US")!, addStamp: false }],
    }]);
  });

  it("writes one transaction with plain inserts, so it applies fully or not at all", () => {
    const withStamp = planFlightCountryBackfill([{ profileId: complete, username: "complete", homeCountryCode: "AE", legs,
      visitedCountries: visited(all.filter(({ code }) => code !== "JP").map(({ code }) => code)), stampCountries: [] }]);
    const sql = flightCountryBackfillSql(withStamp);
    const jp = all.find(({ code }) => code === "JP")!;
    expect(sql.startsWith("begin;\n")).toBe(true);
    expect(sql.trimEnd().endsWith("commit;")).toBe(true);
    expect(sql).not.toContain("on conflict");
    expect(sql).toContain(`('${complete}', 'JP', ${jp.year}, 'visited')`);
    expect(sql).toContain(`('${databaseGeneratedStampId(complete, "JP")}', '${complete}', 'JP', 'generated', 'entry', 'JP', ${jp.year})`);
    expect(flightCountryBackfillSql(plan)).not.toContain("insert into public.stamps");
    expect(flightCountryBackfillSql([])).toBe("-- Nothing to backfill.\n");
  });

  it("never plans the home country, even when it is the only country flown to", () => {
    const homeOnly = planFlightCountryBackfill([{ profileId: complete, username: "home", homeCountryCode: "AE",
      legs: legs.filter(leg => leg.destinationCode === "DXB"), visitedCountries: [], stampCountries: [] }]);
    expect(homeOnly.flatMap(({ countries }) => countries.map(({ code }) => code))).not.toContain("AE");
  });

  it("refuses values that aren't ids or country codes", () => {
    expect(() => flightCountryBackfillSql([{ profileId: "x'); drop table profiles; --", username: "x",
      countries: [{ code: "US", year: 2024, addStamp: true }] }])).toThrow();
  });
});
