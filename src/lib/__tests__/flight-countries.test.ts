import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  getEligibleLandedCountriesForImport, getFlightArrivalCountry, getFlightCountryCount, getLandedCountries,
  getMissingFlightCountries,
} from "../flight-countries";
import { flightDistanceKm, summarizeFlights } from "../flight-stats";
import { parseFlightCsv, prepareFlightImport } from "../importers";
import type { JourneyLeg } from "../types";

const flight = (originCode: string, destinationCode: string, departureDate: string, extra: Partial<JourneyLeg> = {}): JourneyLeg => ({
  id: `${originCode}-${destinationCode}-${departureDate}`,
  mode: "flight", originCode, destinationCode, departureDate, distanceKm: 0, source: "manual", ...extra,
});

describe("landed countries", () => {
  it("offers only recognized arrivals, excluding home, existing and hidden countries", () => {
    const candidates = getLandedCountries([
      flight("KEF", "BOM", "2024-01-01"),
      flight("BOM", "NRT", "2024-01-02"),
      flight("NRT", "HND", "2024-01-03", { isHidden: true }),
      flight("NRT", "SIN", "2024-01-04"),
      flight("SIN", "LAX", "2024-01-05", { isHidden: true }),
      flight("SIN", "QZZ", "2024-01-06"),
    ], "in", [{ countryCode: "sg", status: "transit" }]);
    expect(candidates.map(({ country, landings }) => [country.code, landings])).toEqual([["JP", 1]]);
    expect(getLandedCountries([], "IN", [])).toEqual([]);
  });

  it("leaves connections within 24 hours unchecked and uses the first longer stay's year", () => {
    const arrival = flight("JFK", "LHR", "2023-12-31", { arrivalDate: "2024-01-01", arrivalTime: "09:00" });
    const connection = flight("EGLL", "CDG", "2024-01-02", { departureTime: "09:00" });
    const laterArrival = flight("CDG", "LHR", "2025-01-01", { arrivalDate: "2025-01-01", arrivalTime: "08:00" });
    const laterDeparture = flight("LHR", "JFK", "2025-01-02", { departureTime: "08:01" });
    expect(getLandedCountries([connection, arrival], "FR", [])[0]).toMatchObject({
      country: { code: "GB" }, firstYear: 2024, visitYear: 2024, layoverOnly: true,
    });
    expect(getLandedCountries([laterDeparture, connection, arrival, laterArrival], "FR", [])[0]).toMatchObject({
      country: { code: "GB" }, landings: 2, firstYear: 2024, visitYear: 2025, layoverOnly: false,
    });
  });

  it("marks same-day connections uncertain when arrival timing is missing", () => {
    const arrival = flight("BOM", "LHR", "2024-05-01");
    const next = flight("LHR", "BOM", "2024-05-01", { departureTime: "12:00" });
    expect(getLandedCountries([arrival, next], "IN", [])[0])
      .toMatchObject({ layoverOnly: false, connectionUncertain: true });
    expect(getLandedCountries([arrival, { ...next, departureDate: "2024-05-02" }], "IN", [])[0])
      .toMatchObject({ layoverOnly: false, connectionUncertain: false });
    expect(getLandedCountries([arrival, { ...next, isHidden: true }], "IN", [])[0])
      .toMatchObject({ layoverOnly: false, connectionUncertain: false });
    const timedDeparture = { ...arrival, departureTime: "08:00", durationMin: 540 };
    expect(getLandedCountries([timedDeparture, { ...next, departureDate: "2024-05-02", departureTime: "12:31" }], "IN", [])[0])
      .toMatchObject({ layoverOnly: false, connectionUncertain: false });
  });

  it("uses the uncertain arrival year when a layover happened earlier", () => {
    const earlierArrival = flight("JFK", "LHR", "2024-12-30", {
      arrivalDate: "2024-12-30", arrivalTime: "09:00",
    });
    const earlierDeparture = flight("LHR", "JFK", "2024-12-31", { departureTime: "08:00" });
    const uncertainArrival = flight("JFK", "LHR", "2025-05-01");
    const uncertainDeparture = flight("LHR", "CDG", "2025-05-01", { departureTime: "12:00" });
    const candidates = getLandedCountries(
      [uncertainDeparture, earlierArrival, uncertainArrival, earlierDeparture], "US", [],
    );

    expect(candidates.find(({ country }) => country.code === "GB")).toMatchObject({
      firstYear: 2024, visitYear: 2025, layoverOnly: false, connectionUncertain: true,
    });
    expect(getEligibleLandedCountriesForImport(
      [uncertainArrival], [earlierArrival, earlierDeparture, uncertainArrival, uncertainDeparture], "US", [],
    )).toEqual([]);
  });

  it("uses inferred local arrival time from duration for an overnight connection", () => {
    const inbound = flight("LAX", "LHR", "2024-05-01", { departureTime: "15:00", durationMin: 600 });
    const onward = flight("LHR", "JFK", "2024-05-03", { departureTime: "08:00" });
    expect(getLandedCountries([inbound, onward], "US", [])[0])
      .toMatchObject({ country: { code: "GB" }, layoverOnly: true });
  });

  it("does not infer same-day chronology from CSV row order when times are absent", () => {
    const csv = "Date,From,To,Flight_Number\n2024-05-01,LHR,BOM,BA139\n2024-05-01,BOM,LHR,BA138";
    const flights = prepareFlightImport(parseFlightCsv(csv), []).unique;
    expect(getLandedCountries(flights, "SG", []).map(({ country, layoverOnly }) => [country.code, layoverOnly]))
      .toEqual([["IN", false], ["GB", false]]);
    expect(getLandedCountries([flight("LHR", "LHR", "2024-05-01")], "SG", [])[0].layoverOnly).toBe(false);
  });

  it("finds an onward departure that sorts before the inbound across the date line", () => {
    const inbound = flight("AKL", "HNL", "2025-01-02", {
      departureTime: "20:00", arrivalDate: "2025-01-02", arrivalTime: "06:00",
    });
    const outbound = flight("HNL", "LAX", "2025-01-02", { departureTime: "10:00" });
    const earlier = { ...outbound, departureTime: "05:59" };
    expect(getLandedCountries([outbound, inbound], "NZ", [])[0]).toMatchObject({ country: { code: "US" }, layoverOnly: false });
    expect(getLandedCountries([inbound, { ...outbound, destinationCode: "NRT" }], "NZ", []).find((item) => item.country.code === "US")?.layoverOnly).toBe(true);
    expect(getLandedCountries([inbound, { ...earlier, destinationCode: "NRT" }], "NZ", []).find((item) => item.country.code === "US")?.layoverOnly).toBe(false);
  });

  it("excludes future departure or landing dates using the airports' local dates", () => {
    const legs = [
      flight("AKL", "HNL", "2025-01-03", { arrivalDate: "2025-01-02" }),
      flight("HNL", "NRT", "2025-01-01", { arrivalDate: "2025-01-03" }),
      flight("JFK", "LHR", "2025-01-01", { arrivalDate: "2025-01-02" }),
      flight("LAX", "YVR", "2025-01-03"),
    ];
    const now = new Date("2025-01-01T23:00:00Z");
    expect(getLandedCountries(legs, "NZ", [], now)).toEqual([]);
    expect(getLandedCountries(legs, "NZ", [], new Date("2025-01-02T01:00:00Z"))
      .map(({ country }) => country.code)).toEqual(["GB"]);
  });

  it("recovers the New Year landing date when a duplicate Flighty leg already has a duration", () => {
    const preview = parseFlightCsv(
      "Date,From,To,Gate Departure (Actual),Gate Arrival (Actual),Flight Flighty ID\n" +
      "2024-12-31,JFK,LHR,2024-12-31T20:00,2025-01-01T08:00,new-year",
    );
    const saved = { ...preview.rows[0].leg!, durationMin: 415, departureTime: undefined, arrivalDate: undefined };
    const prepared = prepareFlightImport(preview, [saved]);
    expect(prepared).toMatchObject({ unique: [], duplicateCount: 1 });
    const repaired = prepared.updates?.get(saved);
    expect(repaired).toMatchObject({ durationMin: 415, arrivalDate: "2025-01-01", arrivalTime: "08:00" });
    expect(getLandedCountries([{ ...repaired!, departureTime: undefined }], "US", [])[0])
      .toMatchObject({ country: { code: "GB" }, firstYear: 2025, visitYear: 2025 });
    expect(prepareFlightImport(preview, [{ ...saved, arrivalTime: "09:00" }]).updates).toBeUndefined();
  });

  it("uses diversion airports, recognizes catalog territories, and ignores canceled Flighty rows", () => {
    const csv = [
      "Date,From,To,Canceled,Diverted To,Gate Arrival (Actual)",
      "2024-12-31,MIA,JFK,false,SJU,2025-01-01T00:10",
      "2025-01-01,SJU,LHR,true,,",
    ].join("\n");
    const result = prepareFlightImport(parseFlightCsv(csv), []);
    const candidates = getLandedCountries(result.unique, "IN", []);
    expect(result.unique).toHaveLength(1);
    expect(candidates).toHaveLength(1);
    expect(candidates[0]).toMatchObject({ country: { code: "PR", isTerritory: true }, firstYear: 2025 });
    const diverted = flight("BOM", "JFK", "2024-05-01", { divertedToCode: "SJU", destinationCountryCode: "US" });
    expect(getFlightArrivalCountry(diverted)?.code).toBe("PR");
    expect(getLandedCountries([diverted], "IN", [])[0].country.code).toBe("PR");
    expect(getFlightCountryCount([
      flight("MIA", "JFK", "2024-05-01", {
        originCountryCode: "US", divertedToCode: "SJU", destinationCountryCode: "US",
      }),
    ])).toBe(2);
  });

  it("selects imported non-layover arrivals for the combined flight and country save", () => {
    const diverted = flight("MIA", "JFK", "2024-05-01", { divertedToCode: "SJU", destinationCountryCode: "US" });
    expect(getEligibleLandedCountriesForImport([diverted], [diverted], "IN", [])).toEqual([
      { code: "PR", year: 2024 },
    ]);
    expect(getEligibleLandedCountriesForImport(
      [diverted], [diverted, flight("SJU", "LHR", "2024-05-01")], "IN", [],
    )).toEqual([]);
    expect(getEligibleLandedCountriesForImport([diverted], [diverted], "PR", [])).toEqual([]);
    expect(getEligibleLandedCountriesForImport(
      [diverted], [diverted], "IN", [{ countryCode: "PR", status: "visited" }],
    )).toEqual([]);
  });

  it("keeps imported countries unconfirmed when same-day connection timing is unknown, regardless of order", () => {
    const inbound = flight("BOM", "LHR", "2024-05-01");
    const savedOnward = flight("LHR", "CDG", "2024-05-01");
    for (const resultingLegs of [[inbound, savedOnward], [savedOnward, inbound]]) {
      expect(getLandedCountries(resultingLegs, "IN", []).find(({ country }) => country.code === "GB"))
        .toMatchObject({ layoverOnly: false, connectionUncertain: true });
      expect(getEligibleLandedCountriesForImport([inbound], resultingLegs, "IN", [])).toEqual([]);
    }
  });

  it("uses known departure clocks to rule out an earlier saved same-day departure", () => {
    const inbound = flight("JFK", "LHR", "2024-05-01", { departureTime: "12:00" });
    const earlierSavedDeparture = flight("LHR", "CDG", "2024-05-01", { departureTime: "08:00" });
    for (const resultingLegs of [[inbound, earlierSavedDeparture], [earlierSavedDeparture, inbound]]) {
      expect(getLandedCountries(resultingLegs, "US", []).find(({ country }) => country.code === "GB"))
        .toMatchObject({ layoverOnly: false, connectionUncertain: false });
      expect(getEligibleLandedCountriesForImport([inbound], resultingLegs, "US", [])).toEqual([
        { code: "GB", year: 2024 },
      ]);
    }
  });

  it("does not let an earlier visit make an imported layover eligible for that country", () => {
    const earlierVisit = flight("JFK", "LHR", "2024-01-01");
    const importedLayover = flight("JFK", "LHR", "2024-05-01", {
      arrivalDate: "2024-05-01", arrivalTime: "09:00",
    });
    const savedOnward = flight("LHR", "CDG", "2024-05-02", { departureTime: "08:00" });
    expect(getEligibleLandedCountriesForImport(
      [importedLayover], [earlierVisit, importedLayover, savedOnward], "US", [],
    )).toEqual([]);
  });

  it("offers landed countries from the merged Flighty and OpenFlights fixture legs", () => {
    const read = (file: string) => parseFlightCsv(readFileSync(new URL(`./fixtures/${file}`, import.meta.url), "utf8"));
    const first = prepareFlightImport(read("FlightyExport-QA.csv"), []);
    const second = prepareFlightImport(read("openflights-backup-QA.csv"), first.unique);
    const candidates = getLandedCountries([...second.unique, ...first.unique], "IN", []);
    expect(candidates).toContainEqual(expect.objectContaining({ country: expect.objectContaining({ code: "US" }) }));
    expect(candidates.some(({ country }) => country.code === "IN")).toBe(false);
  });

  describe("a UAE resident's US-heavy Flighty CSV", () => {
    const legs = prepareFlightImport(parseFlightCsv(
      readFileSync(new URL("./fixtures/flighty-frequent-flyer.csv", import.meta.url), "utf8")), []).unique;
    const asVisited = (countries: { code: string; year: number }[]) =>
      countries.map(({ code, year }) => ({ countryCode: code, status: "visited" as const, visitYear: year }));

    it("imported with home guessed as US, then home changed to AE: US is added, AE isn't added again", () => {
      const imported = getEligibleLandedCountriesForImport(legs, legs, "US", []);
      expect(imported.map(({ code }) => code)).not.toContain("US");
      expect(imported.map(({ code }) => code)).toContain("AE");

      const added = getMissingFlightCountries(legs, "AE", asVisited(imported));
      expect(added.map(({ code }) => code)).toEqual(["US"]);
      const codes = [...imported, ...added].map(({ code }) => code);
      expect(codes.filter(code => code === "AE")).toHaveLength(1);
      expect(codes).toHaveLength(13);
    });

    it.each(["US", "AE", "IN", "GB", "JP"])("never adds the home country (%s) from flights", home => {
      expect(getEligibleLandedCountriesForImport(legs, legs, home, []).map(({ code }) => code)).not.toContain(home);
      expect(getMissingFlightCountries(legs, home, []).map(({ code }) => code)).not.toContain(home);
    });

    it("keeps home-country flights in the log and every flight stat", () => {
      const homeFlights = legs.filter(leg => [leg.originCode, leg.destinationCode].includes("DXB"));
      expect(homeFlights.length).toBeGreaterThan(0);
      const stats = summarizeFlights(legs);
      expect(stats.totalFlights).toBe(legs.length);
      expect(stats.totalKm).toBe(Math.round(legs.reduce((sum, leg) => sum + flightDistanceKm(leg), 0)));
      expect(stats.totalKm).toBeGreaterThan(summarizeFlights(legs.filter(leg => !homeFlights.includes(leg))).totalKm);
      expect(stats.airportsCount).toBe(summarizeFlights(legs.filter(leg => !homeFlights.includes(leg))).airportsCount + 1);
      expect(getFlightCountryCount(legs)).toBeGreaterThan(getFlightCountryCount(legs.filter(leg => !homeFlights.includes(leg))));
    });
  });
});
