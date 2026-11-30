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
 * Extract numeric flight identifier so ICAO/IATA prefixes (e.g. BAW117 vs BA117) normalize cleanly.
 */
function extractFlightNumberDigits(serviceNumber?: string): string {
  if (!serviceNumber) return "";
  const match = serviceNumber.trim().match(/(\d+)/);
  return match ? String(Number(match[1])) : "";
}

/**
 * Deduplicate incoming flight legs against existing legs:
 * - Matching externalId (same source) is always a duplicate.
 * - Distinct externalIds from the same source with blank flight numbers are preserved (same-day repeat flights).
 * - Cross-source duplicates normalize flight digits (BAW117 === BA117 on same date + route).
 */
export function deduplicateFlightLegs(
  existing: JourneyLeg[],
  incoming: JourneyLeg[],
): { unique: JourneyLeg[]; duplicateCount: number } {
  const seenExternal = new Set<string>();
  const seenNaturalWithNumber = new Set<string>();
  const seenBlankByRouteDate = new Map<string, Set<string>>();

  const routeDateKey = (l: JourneyLeg) =>
    `${l.departureDate}|${l.originCode.toUpperCase()}|${(l.divertedToCode || l.destinationCode).toUpperCase()}`;

  const record = (leg: JourneyLeg) => {
    if (leg.externalId) seenExternal.add(`${leg.source}:${leg.externalId}`);
    const digits = extractFlightNumberDigits(leg.serviceNumber);
    if (digits) {
      seenNaturalWithNumber.add(`${routeDateKey(leg)}|${digits}`);
    } else {
      const k = routeDateKey(leg);
      const extSet = seenBlankByRouteDate.get(k) ?? new Set<string>();
      extSet.add(leg.externalId ? `${leg.source}:${leg.externalId}` : "no-ext");
      seenBlankByRouteDate.set(k, extSet);
    }
  };

  for (const leg of existing) record(leg);

  const unique: JourneyLeg[] = [];
  let duplicateCount = 0;

  for (const leg of incoming) {
    const extKey = leg.externalId ? `${leg.source}:${leg.externalId}` : null;
    if (extKey && seenExternal.has(extKey)) {
      duplicateCount += 1;
      continue;
    }

    const digits = extractFlightNumberDigits(leg.serviceNumber);
    if (digits) {
      const natKey = `${routeDateKey(leg)}|${digits}`;
      if (seenNaturalWithNumber.has(natKey)) {
        duplicateCount += 1;
        continue;
      }
    } else {
      const k = routeDateKey(leg);
      const existingExts = seenBlankByRouteDate.get(k);
      // Deduplicate cross-source blank-number flights on same route+date even when only one has a time;
      // preserve distinct same-source externalIds (e.g. two separate Flighty UUIDs on the same day).
      if (existingExts) {
        const hasDifferentSameSourceExt =
          extKey !== null &&
          Array.from(existingExts).every(
            (e) => e.startsWith(`${leg.source}:`) && e !== extKey,
          );
        if (!hasDifferentSameSourceExt) {
          duplicateCount += 1;
          continue;
        }
      }
    }

    record(leg);
    unique.push(leg);
  }

  return { unique, duplicateCount };
}

export { exportToOpenFlightsCsv, parseFlightyCsv, parseMyFr24Csv, parseOpenFlightsCsv };
export type { FlightImportResult, ImportedFlightRow } from "./flighty";
