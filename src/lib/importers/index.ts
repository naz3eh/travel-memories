import type { JourneyLeg } from "../types";
import { parseCsvRows } from "./csv";
import { parseFlightyCsv, type FlightImportResult } from "./flighty";
import { parseMyFr24Csv } from "./myfr24";
import { exportToOpenFlightsCsv, parseOpenFlightsCsv } from "./openflights";

export type CsvFlightFormat = "flighty" | "openflights" | "myfr24";

export function detectFlightCsvFormat(csvText: string): CsvFlightFormat {
  const rows = parseCsvRows(csvText);
  if (rows.length === 0) return "flighty";
  const headerLine = rows[0].map((h) => h.trim().toLowerCase()).join("|");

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
  const format = explicitFormat ?? detectFlightCsvFormat(csvText);
  if (format === "openflights") return parseOpenFlightsCsv(csvText);
  if (format === "myfr24") return parseMyFr24Csv(csvText);
  return parseFlightyCsv(csvText);
}

/**
 * Deduplicate incoming flight legs against existing legs using externalId (Flighty UUID)
 * or composite natural key (date + origin + destination + flight number).
 */
export function deduplicateFlightLegs(
  existing: JourneyLeg[],
  incoming: JourneyLeg[],
): { unique: JourneyLeg[]; duplicateCount: number } {
  const seenExternal = new Set<string>();
  const seenNatural = new Set<string>();

  const naturalKey = (l: JourneyLeg) =>
    `${l.departureDate}|${l.originCode.toUpperCase()}|${(l.divertedToCode || l.destinationCode).toUpperCase()}|${(l.serviceNumber || "").toUpperCase()}`;

  for (const leg of existing) {
    if (leg.externalId) seenExternal.add(`${leg.source}:${leg.externalId}`);
    seenNatural.add(naturalKey(leg));
  }

  const unique: JourneyLeg[] = [];
  let duplicateCount = 0;

  for (const leg of incoming) {
    const extKey = leg.externalId ? `${leg.source}:${leg.externalId}` : null;
    const natKey = naturalKey(leg);

    if ((extKey && seenExternal.has(extKey)) || seenNatural.has(natKey)) {
      duplicateCount += 1;
      continue;
    }

    if (extKey) seenExternal.add(extKey);
    seenNatural.add(natKey);
    unique.push(leg);
  }

  return { unique, duplicateCount };
}

export { exportToOpenFlightsCsv, parseFlightyCsv, parseMyFr24Csv, parseOpenFlightsCsv };
export type { FlightImportResult, ImportedFlightRow } from "./flighty";
