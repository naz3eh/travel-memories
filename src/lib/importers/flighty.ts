import { computeFlightDistanceKm, findAirport } from "../airports";
import type { CabinClass, FlightReason, JourneyLeg, SeatType } from "../types";
import { extractTimeString, normalizeDateString, parseCsvRows } from "./csv";

export interface ImportedFlightRow {
  rowIndex: number;
  selected: boolean;
  warning?: string;
  skippedReason?: string;
  leg?: JourneyLeg;
}

export interface FlightImportResult {
  format: "flighty" | "openflights" | "myfr24";
  rows: ImportedFlightRow[];
  importedCount: number;
  skippedCount: number;
  warningCount: number;
  pnrStrippedCount: number;
}

function mapSeatType(raw?: string): SeatType | undefined {
  const val = raw?.trim().toUpperCase();
  if (!val) return undefined;
  if (val === "WINDOW" || val === "W") return "window";
  if (val === "AISLE" || val === "A") return "aisle";
  if (val === "MIDDLE" || val === "M") return "middle";
  return undefined;
}

function mapCabin(raw?: string): CabinClass | undefined {
  const val = raw?.trim().toUpperCase();
  if (!val) return undefined;
  if (val.includes("FIRST") || val === "F") return "first";
  if (val.includes("BUSINESS") || val === "C" || val === "J") return "business";
  if (val.includes("PREMIUM") || val === "P" || val === "W") return "premium_economy";
  if (val.includes("PRIVATE")) return "private";
  if (val.includes("ECONOMY") || val === "Y") return "economy";
  return undefined;
}

function mapReason(raw?: string): FlightReason | undefined {
  const val = raw?.trim().toUpperCase();
  if (!val) return undefined;
  if (val.includes("BUSINESS") || val === "B") return "business";
  if (val.includes("LEISURE") || val === "L") return "leisure";
  if (val.includes("CREW") || val === "C") return "crew";
  return "other";
}

/**
 * Flighty CSV parser:
 * - Matches columns by header name (never hardcoded position)
 * - Drops PNR personal data at import
 * - Skips Canceled=true flights
 * - Routes arc to Diverted To when populated
 * - Preserves Flight Flighty ID for deduplication
 */
export function parseFlightyCsv(csvText: string): FlightImportResult {
  const matrix = parseCsvRows(csvText);
  if (matrix.length < 2) {
    return {
      format: "flighty",
      rows: [],
      importedCount: 0,
      skippedCount: 0,
      warningCount: 0,
      pnrStrippedCount: 0,
    };
  }

  const headers = matrix[0].map((h) => h.trim().toLowerCase());
  const col = (row: string[], ...names: string[]): string => {
    for (const name of names) {
      const idx = headers.indexOf(name.toLowerCase());
      if (idx !== -1 && row[idx] !== undefined) {
        return row[idx].trim();
      }
    }
    return "";
  };

  const rows: ImportedFlightRow[] = [];
  let pnrStrippedCount = 0;

  for (let i = 1; i < matrix.length; i++) {
    const r = matrix[i];
    const pnr = col(r, "PNR", "Booking Reference");
    if (pnr) pnrStrippedCount += 1; // Intentionally dropped; never stored

    const canceled = col(r, "Canceled", "Cancelled").toLowerCase();
    if (canceled === "true" || canceled === "1" || canceled === "yes") {
      rows.push({
        rowIndex: i,
        selected: false,
        skippedReason: "Canceled flight skipped",
      });
      continue;
    }

    const fromCode = col(r, "From", "Origin", "Departure Airport").toUpperCase();
    const scheduledTo = col(r, "To", "Destination", "Arrival Airport").toUpperCase();
    const divertedTo = col(r, "Diverted To").toUpperCase();
    const effectiveTo = divertedTo || scheduledTo;

    if (!fromCode || !effectiveTo) {
      rows.push({
        rowIndex: i,
        selected: false,
        skippedReason: "Missing origin or destination airport code",
      });
      continue;
    }

    const rawDate =
      col(r, "Date") ||
      col(r, "Gate Departure (Actual)") ||
      col(r, "Gate Departure (Scheduled)") ||
      col(r, "Take off (Actual)") ||
      col(r, "Take off (Scheduled)");

    const departureDate = normalizeDateString(rawDate);
    if (!departureDate) {
      rows.push({
        rowIndex: i,
        selected: false,
        warning: `Row ${i + 1}: Could not parse date "${rawDate || "(blank)"}"`,
      });
      continue;
    }

    const airline = col(r, "Airline").toUpperCase();
    const flightNum = col(r, "Flight");
    const serviceNumber = airline && flightNum ? `${airline}${flightNum}` : flightNum || airline;
    const fromAirport = findAirport(fromCode);
    const toAirport = findAirport(effectiveTo);
    const distanceKm = computeFlightDistanceKm(fromCode, effectiveTo);
    const flightyId = col(r, "Flight Flighty ID") || undefined;

    const leg: JourneyLeg = {
      id: flightyId ? `flighty-${flightyId}` : `flighty-${i}-${departureDate}-${fromCode}-${effectiveTo}`,
      mode: "flight",
      originCode: fromAirport?.iata ?? fromCode,
      originName: fromAirport?.city ?? fromCode,
      originCountryCode: fromAirport?.countryCode,
      originLat: fromAirport?.lat,
      originLng: fromAirport?.lng,
      destinationCode: toAirport?.iata ?? effectiveTo,
      destinationName: toAirport?.city ?? effectiveTo,
      destinationCountryCode: toAirport?.countryCode,
      destinationLat: toAirport?.lat,
      destinationLng: toAirport?.lng,
      divertedToCode: divertedTo || undefined,
      carrierCode: airline,
      carrierName: airline,
      serviceNumber,
      equipment: col(r, "Aircraft Type Name", "Aircraft"),
      registration: col(r, "Tail Number", "Registration"),
      distanceKm,
      departureDate,
      departureTime: extractTimeString(
        col(r, "Gate Departure (Actual)") || col(r, "Gate Departure (Scheduled)"),
      ),
      arrivalTime: extractTimeString(
        col(r, "Gate Arrival (Actual)") || col(r, "Gate Arrival (Scheduled)"),
      ),
      seat: col(r, "Seat"),
      seatType: mapSeatType(col(r, "Seat Type")),
      cabinClass: mapCabin(col(r, "Cabin Class")),
      reason: mapReason(col(r, "Flight Reason")),
      notes: col(r, "Notes"),
      externalId: flightyId,
      source: "flighty",
    };

    const warning = divertedTo
      ? `Diverted from ${scheduledTo} to ${divertedTo} — arc routed to ${divertedTo}`
      : undefined;

    rows.push({
      rowIndex: i,
      selected: true,
      warning,
      leg,
    });
  }

  return {
    format: "flighty",
    rows,
    importedCount: rows.filter((r) => r.leg && r.selected).length,
    skippedCount: rows.filter((r) => r.skippedReason).length,
    warningCount: rows.filter((r) => r.warning).length,
    pnrStrippedCount,
  };
}
