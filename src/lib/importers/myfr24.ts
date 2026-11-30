import { computeFlightDistanceKm, findAirport } from "../airports";
import type { CabinClass, FlightReason, JourneyLeg, SeatType } from "../types";
import { normalizeDateString, parseCsvRows } from "./csv";
import type { FlightImportResult, ImportedFlightRow } from "./flighty";

function extractCodeFromBracket(raw: string): string {
  // e.g. "Amsterdam / Schiphol (AMS/EHAM)" -> "AMS"
  const match = raw.match(/\(([A-Z0-9]{2,4})(?:\/[A-Z0-9]{2,4})?\)/i);
  if (match) return match[1].toUpperCase();
  return raw.trim().toUpperCase();
}

function extractNameBeforeBracket(raw: string): string {
  const idx = raw.indexOf("(");
  return (idx > 0 ? raw.slice(0, idx) : raw).trim();
}

function mapFr24SeatType(raw?: string): SeatType | undefined {
  const v = raw?.trim();
  if (v === "1") return "window";
  if (v === "2") return "middle";
  if (v === "3") return "aisle";
  return undefined;
}

function mapFr24Class(raw?: string): CabinClass | undefined {
  const v = raw?.trim();
  if (v === "1") return "economy";
  if (v === "2") return "business";
  if (v === "3") return "first";
  if (v === "4") return "premium_economy";
  if (v === "5") return "private";
  return undefined;
}

function mapFr24Reason(raw?: string): FlightReason | undefined {
  const v = raw?.trim();
  if (v === "1") return "leisure";
  if (v === "2") return "business";
  if (v === "3") return "crew";
  if (v === "4") return "other";
  return undefined;
}

function parseFr24Duration(raw?: string): number | undefined {
  if (!raw) return undefined;
  const m = raw.trim().match(/^(\d{1,2}):(\d{2})/);
  if (!m) return undefined;
  return Number(m[1]) * 60 + Number(m[2]);
}

/**
 * myFlightradar24 CSV parser:
 * - Parses bracketed airport codes "Amsterdam / Schiphol (AMS/EHAM)" and airlines "Delta Air Lines (DL/DAL)"
 * - Maps numeric Seat type (1/2/3) and Flight class (1-5)
 * - Flags blank dates explicitly for user review instead of dropping silently
 */
export function parseMyFr24Csv(csvText: string): FlightImportResult {
  const matrix = parseCsvRows(csvText);
  if (matrix.length < 2) {
    return {
      format: "myfr24",
      rows: [],
      importedCount: 0,
      skippedCount: 0,
      warningCount: 0,
      pnrStrippedCount: 0,
    };
  }

  const headers = matrix[0].map((h) => h.trim().toLowerCase());
  const col = (row: string[], name: string, fallbackIndex: number): string => {
    const idx = headers.indexOf(name.toLowerCase());
    const cell = idx !== -1 ? row[idx] : row[fallbackIndex];
    return (cell ?? "").trim();
  };

  const rows: ImportedFlightRow[] = [];

  for (let i = 1; i < matrix.length; i++) {
    const r = matrix[i];
    const rawDate = col(r, "Date", 0);
    const fromRaw = col(r, "From", 2);
    const toRaw = col(r, "To", 3);

    const fromCode = extractCodeFromBracket(fromRaw);
    const toCode = extractCodeFromBracket(toRaw);

    if (!fromCode || !toCode) {
      rows.push({
        rowIndex: i,
        selected: false,
        skippedReason: "Missing From or To airport",
      });
      continue;
    }

    const departureDate = normalizeDateString(rawDate);
    if (!departureDate) {
      rows.push({
        rowIndex: i,
        selected: false,
        warning: `Row ${i + 1} (${fromCode} → ${toCode}): Blank or incomplete date — please fill in before importing`,
      });
      continue;
    }

    const fromAirport = findAirport(fromCode);
    const toAirport = findAirport(toCode);
    const airlineRaw = col(r, "Airline", 7);
    const carrierCode = extractCodeFromBracket(airlineRaw);
    const carrierName = extractNameBeforeBracket(airlineRaw);
    const depTime = col(r, "Dep time", 4).slice(0, 5) || undefined;
    const arrTime = col(r, "Arr time", 5).slice(0, 5) || undefined;
    const serviceNumber = col(r, "Flight number", 1).toUpperCase();

    const leg: JourneyLeg = {
      id: `fr24-${i}-${departureDate}-${fromCode}-${toCode}-${depTime ?? ""}-${serviceNumber}-${carrierCode}`,
      mode: "flight",
      originCode: fromAirport?.iata ?? fromCode,
      originName: fromAirport?.city ?? extractNameBeforeBracket(fromRaw),
      originCountryCode: fromAirport?.countryCode,
      originLat: fromAirport?.lat,
      originLng: fromAirport?.lng,
      destinationCode: toAirport?.iata ?? toCode,
      destinationName: toAirport?.city ?? extractNameBeforeBracket(toRaw),
      destinationCountryCode: toAirport?.countryCode,
      destinationLat: toAirport?.lat,
      destinationLng: toAirport?.lng,
      carrierCode,
      carrierName,
      serviceNumber,
      equipment: col(r, "Aircraft", 8),
      registration: col(r, "Registration", 9),
      distanceKm: computeFlightDistanceKm(
        fromAirport?.iata ?? fromCode,
        toAirport?.iata ?? toCode,
      ),
      durationMin: parseFr24Duration(col(r, "Duration", 6)),
      departureDate,
      departureTime: depTime,
      arrivalTime: arrTime,
      seat: col(r, "Seat number", 10),
      seatType: mapFr24SeatType(col(r, "Seat type", 11)),
      cabinClass: mapFr24Class(col(r, "Flight class", 12)),
      reason: mapFr24Reason(col(r, "Flight reason", 13)),
      notes: col(r, "Note", 14),
      source: "myfr24",
    };

    rows.push({ rowIndex: i, selected: true, leg });
  }

  return {
    format: "myfr24",
    rows,
    importedCount: rows.filter((r) => r.leg && r.selected).length,
    skippedCount: rows.filter((r) => r.skippedReason).length,
    warningCount: rows.filter((r) => r.warning).length,
    pnrStrippedCount: 0,
  };
}
