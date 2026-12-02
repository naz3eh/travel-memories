import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { findAirport } from "../airports";
import { DEMO_SAM_DATA } from "../demo-data";
import { collectFlightArcs, latLonToUnitVec3 } from "../flight-arcs";
import { databaseSafeLegId } from "../flight-leg-id";
import { summarizeFlights } from "../flight-stats";
import { deduplicateFlightLegs, exportToOpenFlightsCsv, parseFlightCsv, prepareFlightImport } from "../importers";
import type { FlightImportResult } from "../importers";
import { calculateTravellerScore } from "../scoring";

const fixture = (name: string) =>
  readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8").replace(/\r?\n/g, "\r\n");
const legsFor = (result: FlightImportResult) => result.rows.flatMap((row) => row.leg ? [row.leg] : []);
const flighty = parseFlightCsv(fixture("flighty-frequent-flyer.csv"));
const openflights = parseFlightCsv(fixture("openflights-flight-log.csv"));
const importedFlighty = deduplicateFlightLegs([], legsFor(flighty));
const importedOpenFlights = deduplicateFlightLegs(importedFlighty.unique, legsFor(openflights));
const merged = [...importedOpenFlights.unique, ...importedFlighty.unique];

describe("Frequent flyer import", () => {
  it("reads Flighty's real headers and timezone-local gate times across the date line", () => {
    expect(flighty).toMatchObject({ format: "flighty", importedCount: 39, skippedCount: 2, warningCount: 3, pnrStrippedCount: 1 });
    expect(flighty.rows[0].leg).toMatchObject({
      serviceNumber: "UAL29",
      durationMin: 1027,
      distanceKm: 13580,
      cabinClass: "premium_economy",
      notes: 'Across the Pacific,\r\nview of "nothing but blue".',
    });
    expect(JSON.stringify(flighty)).not.toContain("DEMO29");
    expect(flighty.rows.find((row) => row.leg?.serviceNumber === "ANZ8")?.leg?.durationMin).toBe(725);
    expect(flighty.rows.find((row) => row.leg?.serviceNumber === "THY721")?.leg).toMatchObject({
      destinationCode: "SAW", destinationCountryCode: "TR", distanceKm: 4777, durationMin: 380,
    });
    expect(flighty.rows.find((row) => row.leg?.destinationCode === "QZZ")).toMatchObject({
      warning: expect.stringContaining("Unknown airport"),
      leg: { distanceKm: 0 },
    });
    expect(flighty.rows.filter((row) => !row.selected).map((row) => row.skippedReason)).toEqual([
      "Canceled flight skipped", "Invalid departure date",
    ]);
  });

  it("reads OpenFlights units, date-only and timestamp formats, and rejects invalid metrics", () => {
    expect(openflights).toMatchObject({ format: "openflights", importedCount: 8, skippedCount: 2, warningCount: 2 });
    expect(openflights.rows[2].leg).toMatchObject({
      departureDate: "2019-05-03", departureTime: "13:45", distanceKm: 4162, durationMin: 375, seatType: "aisle",
    });
    expect(openflights.rows[3].leg?.departureTime).toBeUndefined();
    expect(openflights.rows[4].leg).toMatchObject({ cabinClass: "first", reason: "crew" });
    expect(openflights.rows[6].leg).toMatchObject({ originCode: "QZZ", distanceKm: 642 });
    expect(openflights.rows[7].leg).toMatchObject({ distanceKm: 1093 });
    expect(openflights.rows[7].leg?.durationMin).toBeUndefined();
  });

  it("merges duplicates across both files and reimports without discarding same-day flights", () => {
    expect(importedFlighty.duplicateCount).toBe(1);
    expect(importedOpenFlights.duplicateCount).toBe(2);
    expect(deduplicateFlightLegs(merged, legsFor(flighty))).toEqual({ unique: [], duplicateCount: 39 });
    expect(deduplicateFlightLegs(merged, legsFor(openflights))).toEqual({ unique: [], duplicateCount: 8 });
    expect(merged.filter((leg) => leg.departureDate === "2024-03-08")).toHaveLength(2);
    expect(merged.filter((leg) => leg.departureDate === "2024-02-10")).toHaveLength(2);
    expect(new Set(merged.map((leg) => leg.id)).size).toBe(merged.length);
  });

  it("preserves different same-day departures and alphanumeric flight designators", () => {
    const csv = "Date,From,To,Flight_Number,Airline\n2024-02-01 08:00,BOM,DEL,6E123,IndiGo\n2024-02-01 17:00,BOM,DEL,6E123,IndiGo\n2024-02-01,BOM,DEL,6E124,IndiGo";
    const legs = legsFor(parseFlightCsv(csv));
    expect(legs.map((leg) => leg.carrierCode)).toEqual(["6E", "6E", "6E"]);
    expect(deduplicateFlightLegs([], legs).unique).toHaveLength(3);
    expect(deduplicateFlightLegs(legs, legs).unique).toHaveLength(0);
  });

  it("reports empty, unrelated and malformed files; never interprets an airport database as flights", () => {
    expect(parseFlightCsv("").error).toMatch(/empty/);
    expect(parseFlightCsv("Date,From,To,Flight_Number").error).toMatch(/No flight rows/);
    expect(parseFlightCsv('1,"Goroka Airport","Goroka","Papua New Guinea","GKA","AYGA"').error).toMatch(/headers/);
    expect(parseFlightCsv('Date,From,To\n2025-01-01,BOM,"LHR')).toMatchObject({
      importedCount: 0, rows: [], error: expect.stringContaining("not closed"),
    });
  });
});

describe("Imported flight stats, score and globe", () => {
  it("imports catalog and legacy ICAO aliases for airports with overrides", () => {
    expect(findAirport("OKKK")).toBe(findAirport("OKBK"));
    expect(findAirport("UZTT")).toBe(findAirport("UTTT"));
    const [leg] = legsFor(parseFlightCsv("Date,From,To,Flight_Number\n2025-01-01,OKKK,UZTT,123"));
    expect(leg).toMatchObject({ originCode: "KWI", destinationCode: "TAS" });
    expect(leg.distanceKm).toBeGreaterThan(0);
    expect(collectFlightArcs([leg]).routes.has("KWI|TAS")).toBe(true);
  });

  it("uses deduplicated legs, canonical airlines and known flight times", () => {
    expect(summarizeFlights(merged)).toMatchObject({
      totalFlights: 44,
      totalKm: 252175,
      earthLaps: 6.29,
      totalMinutes: 10572,
      flightsWithDuration: 17,
      airportsCount: 21,
      countriesCount: 14,
      airlinesCount: 16,
      longest: { distanceKm: 13580 },
    });
    const before = calculateTravellerScore({ ...DEMO_SAM_DATA, legs: [] });
    const after = calculateTravellerScore({ ...DEMO_SAM_DATA, legs: merged });
    expect(after.totalFlights).toBe(44);
    expect(after.totalFlightKm).toBe(252175);
    expect(after.flightsPoints).toBeCloseTo(40 * Math.log2(1 + 252175 / 40075), 1);
    expect(after.total).toBeGreaterThan(before.total);
    expect(after.visitedCount).toBe(before.visitedCount);
  });

  it("leaves empty and unavailable metrics unestimated", () => {
    expect(summarizeFlights([])).toMatchObject({
      totalFlights: 0, totalKm: 0, flightsWithDuration: 0, countriesCount: 0, longest: undefined,
    });
    const invalid = { ...merged[0], originCode: "QZZ", distanceKm: Infinity, durationMin: NaN };
    expect(summarizeFlights([invalid])).toMatchObject({ totalKm: 0, totalMinutes: 0, longest: undefined });
    expect(calculateTravellerScore({ ...DEMO_SAM_DATA, legs: [invalid] }).flightsPoints).toBe(0);
  });

  it("plots the shorter spherical paths across the antimeridian, and skips missing coordinates", () => {
    const { endpoints, routes } = collectFlightArcs(merged, 24);
    for (const route of ["LAX|NRT", "LAX|SYD", "AKL|SFO"]) {
      const points = routes.get(route)!;
      expect(points).toHaveLength(45);
      expect(points.every((point) => point.length() > 1 && [point.x, point.y, point.z].every(Number.isFinite))).toBe(true);
      expect(points.some((point, i) => i > 0 && point.x < 0 && point.z * points[i - 1].z < 0)).toBe(true);
      const [a, b] = route.split("|");
      const start = points[0].clone().normalize();
      const end = points[44].clone().normalize();
      const from = endpoints.get(a)!;
      const to = endpoints.get(b)!;
      expect(Math.min(start.angleTo(from) + end.angleTo(to), start.angleTo(to) + end.angleTo(from))).toBeCloseTo(0, 5);
    }
    expect(routes.has("BOM|SAW")).toBe(true);
    expect(endpoints.has("QZZ")).toBe(false);
    expect(collectFlightArcs([], 24).routes.size).toBe(0);
  });

  it("handles antipodal points without collapsing inside the globe", () => {
    const leg = { ...merged[0], originCode: "X1", originLat: 0, originLng: 0,
      destinationCode: "X2", destinationLat: 0, destinationLng: 180 };
    const points = collectFlightArcs([leg], 24).routes.get("X1|X2")!;
    expect(points[22].angleTo(latLonToUnitVec3(0, 0))).toBeCloseTo(Math.PI / 2);
    expect(points[22].length()).toBeGreaterThan(1);
    expect(collectFlightArcs([{ ...leg, destinationLat: Infinity }], 24).routes.size).toBe(0);
  });
});

describe("Supplied frequent-flyer QA exports", () => {
  const flightyCsv = parseFlightCsv(fixture("FlightyExport-QA.csv"));
  const openFlightsCsv = parseFlightCsv(fixture("openflights-backup-QA.csv"));
  const first = prepareFlightImport(flightyCsv, []);
  const second = prepareFlightImport(openFlightsCsv, first.unique);
  const all = [...second.unique, ...first.unique];

  it("keeps same-position OpenFlights rows for different airlines distinct", () => {
    const header = "Date,From,To,Flight_Number,Airline\n";
    const airlineA = parseFlightCsv(`${header}2024-05-01,JFK,LHR,123,Airline A\n`);
    const airlineB = parseFlightCsv(`${header}2024-05-01,JFK,LHR,123,Airline B\n`);
    const [firstLeg] = legsFor(airlineA);
    const [secondLeg] = legsFor(airlineB);
    const prepared = prepareFlightImport({ ...airlineA, rows: [...airlineA.rows, ...airlineB.rows] }, []);

    expect(firstLeg.id).toBe(secondLeg.id);
    expect(prepared.unique).toEqual([firstLeg, secondLeg]);
    expect(databaseSafeLegId("profile-a", firstLeg)).not.toBe(databaseSafeLegId("profile-a", secondLeg));
  });

  it("preserves the computed Flighty durations on an OpenFlights CSV round trip", () => {
    const reimported = parseFlightCsv(exportToOpenFlightsCsv(first.unique));
    const legs = legsFor(reimported);
    expect(reimported).toMatchObject({ format: "openflights", importedCount: 39, skippedCount: 0 });
    expect(legs.map((leg) => leg.durationMin)).toEqual(first.unique.map((leg) => leg.durationMin));
    expect(summarizeFlights(legs)).toMatchObject({ totalMinutes: 10705, flightsWithDuration: 39 });
  });

  it("plans duration repairs on a duplicate-only Flighty reimport without overwriting saved data", () => {
    const [computed, timed] = first.unique;
    const saved = { ...computed, durationMin: undefined, notes: "My saved notes", isHidden: true };
    const alreadyTimed = { ...timed, durationMin: 123 };
    const prepared = prepareFlightImport(flightyCsv, [saved, alreadyTimed, ...first.unique.slice(2)]);
    expect(prepared.unique).toEqual([]);
    expect(prepared.duplicateCount).toBe(40);
    expect([...prepared.updates!.entries()]).toEqual([[saved, { ...saved, durationMin: computed.durationMin }]]);
    expect(saved.durationMin).toBeUndefined();
    expect(prepareFlightImport(flightyCsv, first.unique).updates).toBeUndefined();
  });

  it("does not apply a diversion's duration to a saved flight with a different destination", () => {
    const header = "Date,Airline,Flight,From,To,Diverted To,Gate Departure (Actual),Gate Arrival (Actual),Flight Flighty ID\n";
    const saved = legsFor(parseFlightCsv(header + "2025-01-15,AA,318,EZE,DFW,,,,trip"))[0];
    const preview = parseFlightCsv(
      header + "2025-01-15,AA,318,EZE,DFW,MIA,2025-01-15T09:00-03:00,2025-01-15T15:00-05:00,trip",
    );
    expect(legsFor(preview)[0]).toMatchObject({ destinationCode: "MIA", durationMin: 480 });
    expect(saved).toMatchObject({ destinationCode: "DFW" });
    const prepared = prepareFlightImport(preview, [saved]);
    expect(prepared).toMatchObject({ unique: [], duplicateCount: 1 });
    expect(prepared.updates).toBeUndefined();
  });

  it("leaves missing and invalid durations blank in both the export and hours totals", () => {
    const legs = [
      { ...first.unique[0], durationMin: undefined },
      { ...first.unique[1], durationMin: Infinity },
      { ...first.unique[2], durationMin: 2.5 },
      { ...first.unique[3], durationMin: 0 },
    ];
    const reimported = legsFor(parseFlightCsv(exportToOpenFlightsCsv(legs)));
    expect(reimported.map((leg) => leg.durationMin)).toEqual([undefined, undefined, undefined, undefined]);
    expect(summarizeFlights(legs)).toMatchObject({ totalMinutes: 0, flightsWithDuration: 0 });
  });

  it("keeps canceled flight details and identifies duplicates in the same preview used by the UI", () => {
    expect(first.unique).toHaveLength(39);
    expect(first.duplicateCount).toBe(1);
    expect(first.rows).toContainEqual(expect.objectContaining({
      flight: { departureDate: "2023-10-20", originCode: "SFO", destinationCode: "NRT", serviceNumber: "UAL837" },
      status: "Canceled flight skipped",
    }));
    expect(first.rows.filter((row) => row.status === "Duplicate flight skipped")).toHaveLength(1);
    expect(second.unique).toHaveLength(11);
    expect(second.duplicateCount).toBe(4);
    expect(prepareFlightImport(flightyCsv, all).unique).toHaveLength(0);
    const repeated = prepareFlightImport(openFlightsCsv, all);
    expect(repeated.unique).toHaveLength(0);
    expect(repeated.duplicateCount).toBe(15);
    expect(repeated.rows.every((row) => row.status === "Duplicate flight skipped")).toBe(true);
    expect(prepareFlightImport(null, [])).toEqual({ rows: [], unique: [], duplicateCount: 0 });
  });

  it("matches the QA distance, duration, endpoint and score totals", () => {
    expect(summarizeFlights(first.unique)).toMatchObject({
      totalFlights: 39, totalKm: 125250, totalMinutes: 10705, airportsCount: 34, countriesCount: 25,
    });
    expect(summarizeFlights(all)).toMatchObject({
      totalFlights: 50, totalKm: 157815, totalMinutes: 13520, airportsCount: 41, countriesCount: 30, airlinesCount: 28,
    });
    const score = calculateTravellerScore({
      ...DEMO_SAM_DATA,
      visitedCountries: [{ countryCode: "IN", status: "visited" }],
      stamps: [], memories: [], landBorders: [], legs: all,
    });
    expect(score.total).toBe(127);
  });

  it("resolves every QA airport and renders every distinct pair, including Burbank and the diversion", () => {
    expect(all.every((leg) => findAirport(leg.originCode) && findAirport(leg.destinationCode))).toBe(true);
    const burbank = first.unique.find((leg) => leg.originCode === "BUR")!;
    expect(burbank).toMatchObject({ distanceKm: 525, durationMin: 80 });
    expect(findAirport("KBUR")?.iata).toBe("BUR");
    expect(summarizeFlights([{ ...burbank, distanceKm: 0 }]).totalKm).toBe(525);
    expect(collectFlightArcs(first.unique).routes.size).toBe(37);
    const { endpoints, routes } = collectFlightArcs(all);
    expect(routes.size).toBe(47);
    expect(routes.has("BUR|SFO")).toBe(true);
    expect(routes.has("EZE|MIA")).toBe(true);
    expect(routes.has("EZE|JFK")).toBe(false);
    expect(endpoints.size).toBe(41);
  });

  it("warns in preview instead of marking an airport outside the catalog ready", () => {
    expect(prepareFlightImport(flighty, []).rows.find((row) => row.flight?.destinationCode === "QZZ")?.status)
      .toContain("Unknown airport: QZZ");
  });
});
