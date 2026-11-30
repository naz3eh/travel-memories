import { airlineKey, flightDesignator } from "../airlines";
import { findAirport } from "../airports";
import { flightDurationMin } from "../flight-stats";
import type { JourneyLeg } from "../types";
import { parseCsvRows } from "./csv";
import { parseFlightyCsv, type FlightImportResult } from "./flighty";
import { parseMyFr24Csv } from "./myfr24";
import { exportToOpenFlightsCsv, parseOpenFlightsCsv } from "./openflights";

export type CsvFlightFormat = "flighty" | "openflights" | "myfr24";

export function detectFlightCsvFormat(csvText: string): CsvFlightFormat {
  return detectFormat(parseCsvRows(csvText)[0]?.map((h) => h.trim().toLowerCase()) ?? []);
}

function detectFormat(headers: string[]): CsvFlightFormat {
  const headerLine = headers.join("|");

  if (
    headerLine.includes("flight flighty id") ||
    headerLine.includes("gate departure (scheduled)") ||
    headerLine.includes("diverted to") ||
    headerLine.includes("pnr")
  ) {
    return "flighty";
  }

  if (
    headerLine.includes("flight number") &&
    (headerLine.includes("dep time") || headerLine.includes("flight class") || headerLine.includes("dep_id"))
  ) {
    return "myfr24";
  }

  if (
    headerLine.includes("flight_number") ||
    headerLine.includes("seat_type") ||
    headerLine.includes("from_oid")
  ) {
    return "openflights";
  }

  return "flighty";
}

export function parseFlightCsv(
  csvText: string,
  explicitFormat?: CsvFlightFormat,
): FlightImportResult {
  let format = explicitFormat ?? "flighty";
  const errorResult = (error: string): FlightImportResult => ({
    format, rows: [], importedCount: 0, skippedCount: 0, warningCount: 0, pnrStrippedCount: 0, error,
  });
  let rows: string[][];
  try {
    rows = parseCsvRows(csvText);
  } catch (error) {
    return errorResult(error instanceof Error ? error.message : "Could not read the CSV.");
  }
  if (rows.length === 0) return errorResult("This CSV is empty.");
  const headers = rows[0].map((h) => h.trim().toLowerCase());
  format = explicitFormat ?? detectFormat(headers);
  const has = (...names: string[]) => names.some((name) => headers.includes(name));
  if (!has("from", "origin", "departure airport") || !has("to", "destination", "arrival airport") ||
      !has("date", "gate departure (actual)", "gate departure (scheduled)", "take off (actual)", "take off (scheduled)")) {
    return errorResult("Unrecognized flight CSV headers. Choose a Flighty, OpenFlights or myFlightradar24 export.");
  }
  if (rows.length < 2) return errorResult("No flight rows were found below the CSV header.");
  if (format === "openflights") return parseOpenFlightsCsv(csvText);
  if (format === "myfr24") return parseMyFr24Csv(csvText);
  return parseFlightyCsv(csvText);
}

export function deduplicateFlightLegs(
  existing: JourneyLeg[],
  incoming: JourneyLeg[],
): { unique: JourneyLeg[]; duplicateCount: number; updates?: ReadonlyMap<JourneyLeg, JourneyLeg> } {
  const seenExternal = new Map<string, JourneyLeg>();
  const routeBuckets = new Map<string, JourneyLeg[]>();
  const codeKey = (code: string) => findAirport(code)?.iata ?? code.trim().toUpperCase();
  const routeDateKey = (leg: JourneyLeg) =>
    `${leg.departureDate}|${codeKey(leg.originCode)}|${codeKey(leg.divertedToCode || leg.destinationCode)}`;

  const record = (leg: JourneyLeg) => {
    if (leg.mode !== "flight") return;
    if (leg.externalId) seenExternal.set(`${leg.source}:${leg.externalId}`, leg);
    const key = routeDateKey(leg);
    const bucket = routeBuckets.get(key);
    if (bucket) bucket.push(leg);
    else routeBuckets.set(key, [leg]);
  };

  const matches = (a: JourneyLeg, b: JourneyLeg) => {
    const serviceA = flightDesignator(a.serviceNumber);
    const serviceB = flightDesignator(b.serviceNumber);
    const carrierA = airlineKey(serviceA?.carrier || a.carrierCode, a.carrierName);
    const carrierB = airlineKey(serviceB?.carrier || b.carrierCode, b.carrierName);
    if (carrierA && carrierB && carrierA !== carrierB) return false;
    const sameTime = Boolean(a.departureTime && a.departureTime === b.departureTime);
    const differentTime = Boolean(a.departureTime && b.departureTime && !sameTime);
    if (serviceA && serviceB) {
      return serviceA.number === serviceB.number && (a.source !== b.source || !differentTime);
    }
    if (a.source === b.source && a.externalId && b.externalId && a.externalId !== b.externalId) return false;
    if (serviceA || serviceB) return a.source !== b.source && sameTime;
    return !differentTime || (a.source !== b.source && Boolean(
      (a.scheduledDepartureTime && a.scheduledDepartureTime === b.departureTime) ||
      (b.scheduledDepartureTime && b.scheduledDepartureTime === a.departureTime),
    ));
  };

  for (const leg of existing) record(leg);

  const stored = new Set(existing);
  const updates = new Map<JourneyLeg, JourneyLeg>();
  const unique: JourneyLeg[] = [];
  let duplicateCount = 0;

  for (const leg of incoming) {
    const extKey = leg.externalId ? `${leg.source}:${leg.externalId}` : null;
    const duplicate = (extKey ? seenExternal.get(extKey) : undefined) ??
      routeBuckets.get(routeDateKey(leg))?.find((other) => matches(other, leg));
    if (duplicate) {
      duplicateCount += 1;
      if (stored.has(duplicate) && duplicate.source === "flighty" && leg.source === "flighty" &&
          routeDateKey(duplicate) === routeDateKey(leg)) {
        const saved = updates.get(duplicate) ?? duplicate;
        const durationMin = flightDurationMin(leg);
        const repairDuration = flightDurationMin(saved) === undefined && durationMin !== undefined;
        const arrivalDate = saved.arrivalDate ??
          (saved.arrivalTime && saved.arrivalTime !== leg.arrivalTime ? undefined : leg.arrivalDate);
        const arrivalTime = saved.arrivalTime ??
          (saved.arrivalDate && saved.arrivalDate !== leg.arrivalDate ? undefined : leg.arrivalTime);
        if (repairDuration || arrivalDate !== saved.arrivalDate || arrivalTime !== saved.arrivalTime) {
          updates.set(duplicate, {
            ...saved,
            durationMin: repairDuration ? durationMin : saved.durationMin,
            departureTime: saved.departureTime ?? leg.departureTime,
            scheduledDepartureTime: saved.scheduledDepartureTime ?? leg.scheduledDepartureTime,
            arrivalDate,
            arrivalTime,
          });
        }
      }
      continue;
    }

    record(leg);
    unique.push(leg);
  }

  return { unique, duplicateCount, ...(updates.size ? { updates } : {}) };
}

export function prepareFlightImport(preview: FlightImportResult | null, existing: JourneyLeg[]) {
  const rows = preview?.rows ?? [];
  const incoming = rows.flatMap((row) => row.selected && row.leg ? [row.leg] : []);
  const result = deduplicateFlightLegs(existing, incoming);
  const ready = new Set(result.unique);
  return {
    ...result,
    rows: rows.map((row) => ({
      rowIndex: row.rowIndex,
      flight: row.leg ?? row.flight,
      status: row.selected && row.leg && !ready.has(row.leg)
        ? "Duplicate flight skipped"
        : row.warning || row.skippedReason || "Ready",
    })),
  };
}

export { exportToOpenFlightsCsv, parseFlightyCsv, parseMyFr24Csv, parseOpenFlightsCsv };
export type { FlightImportResult, ImportedFlightRow } from "./flighty";
