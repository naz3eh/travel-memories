import { computeFlightDistanceKm, findAirport } from "../airports";
import { flightDesignator } from "../airlines";
import { flightDurationMin } from "../flight-stats";
import type { CabinClass, FlightReason, JourneyLeg, SeatType } from "../types";
import { escapeCsvCell, extractTimeString, normalizeDateString, parseCsvRows } from "./csv";
import type { FlightImportResult, ImportedFlightRow } from "./flighty";

const MILES_TO_KM = 1.609344;

function parseDurationMinutes(raw?: string): number | undefined {
  if (!raw) return undefined;
  const m = raw.trim().match(/^(\d{1,2}):([0-5]\d)(?::[0-5]\d)?$/);
  if (!m) return undefined;
  return Number(m[1]) * 60 + Number(m[2]);
}

function formatDurationMinutes(minutes?: number): string {
  if (minutes === undefined) return "";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function mapOpenFlightsSeat(raw?: string): SeatType | undefined {
  const v = raw?.trim().toUpperCase();
  if (v === "W") return "window";
  if (v === "A") return "aisle";
  if (v === "M") return "middle";
  return undefined;
}

function mapOpenFlightsClass(raw?: string): CabinClass | undefined {
  const v = raw?.trim().toUpperCase();
  if (v === "F") return "first";
  if (v === "C") return "business";
  if (v === "P") return "premium_economy";
  if (v === "Y") return "economy";
  return undefined;
}

function mapOpenFlightsReason(raw?: string): FlightReason | undefined {
  const v = raw?.trim().toUpperCase();
  if (v === "B") return "business";
  if (v === "L") return "leisure";
  if (v === "C") return "crew";
  if (v === "O") return "other";
  return undefined;
}

/**
 * OpenFlights CSV rev 0.41 parser.
 * Columns: Date, From, To, Flight_Number, Airline, Distance, Duration, Seat, Seat_Type, Class, Reason, Plane, Registration, Trip, Note, ...
 */
export function parseOpenFlightsCsv(csvText: string): FlightImportResult {
  const matrix = parseCsvRows(csvText);
  if (matrix.length < 2) {
    return {
      format: "openflights",
      rows: [],
      importedCount: 0,
      skippedCount: 0,
      warningCount: 0,
      pnrStrippedCount: 0,
    };
  }

  const headers = matrix[0].map((h) => h.trim().toLowerCase());
  const col = (row: string[], name: string): string => {
    const idx = headers.indexOf(name.toLowerCase());
    return (row[idx] ?? "").trim();
  };

  const rows: ImportedFlightRow[] = [];

  for (let i = 1; i < matrix.length; i++) {
    const r = matrix[i];
    const rawDate = col(r, "Date");
    const fromRaw = (col(r, "From") || col(r, "Origin") || col(r, "Departure airport")).toUpperCase();
    const toRaw = (col(r, "To") || col(r, "Destination") || col(r, "Arrival airport")).toUpperCase();

    if (!fromRaw || !toRaw) {
      rows.push({
        rowIndex: i,
        selected: false,
        skippedReason: "Missing From or To airport code",
      });
      continue;
    }

    const departureDate = normalizeDateString(rawDate);
    if (!departureDate) {
      rows.push({
        rowIndex: i,
        selected: false,
        warning: `Row ${i + 1}: Invalid OpenFlights date "${rawDate || "(blank)"}"`,
        skippedReason: "Invalid departure date",
      });
      continue;
    }

    const fromAirport = findAirport(fromRaw);
    const toAirport = findAirport(toRaw);
    const flightNumber = col(r, "Flight_Number").toUpperCase();
    const airlineName = col(r, "Airline");
    const carrierCode = flightDesignator(flightNumber)?.carrier || "";
    const distanceMiles = Number(col(r, "Distance").replace(/,/g, ""));
    const computedKm = computeFlightDistanceKm(
      fromAirport?.iata ?? fromRaw,
      toAirport?.iata ?? toRaw,
    );
    const distanceKm =
      Number.isFinite(distanceMiles * MILES_TO_KM) && distanceMiles > 0
        ? Math.round(distanceMiles * MILES_TO_KM)
        : computedKm;

    const departureTime = extractTimeString(rawDate);
    const leg: JourneyLeg = {
      id: `of-${i}-${departureDate}-${fromRaw}-${toRaw}-${flightNumber || airlineName}-${departureTime ?? ""}`,
      mode: "flight",
      originCode: fromAirport?.iata ?? fromRaw,
      originName: fromAirport?.city ?? fromRaw,
      originCountryCode: fromAirport?.countryCode,
      originLat: fromAirport?.lat,
      originLng: fromAirport?.lng,
      destinationCode: toAirport?.iata ?? toRaw,
      destinationName: toAirport?.city ?? toRaw,
      destinationCountryCode: toAirport?.countryCode,
      destinationLat: toAirport?.lat,
      destinationLng: toAirport?.lng,
      carrierCode,
      carrierName: airlineName || carrierCode,
      serviceNumber: flightNumber,
      equipment: col(r, "Plane"),
      registration: col(r, "Registration"),
      distanceKm,
      durationMin: parseDurationMinutes(col(r, "Duration")),
      departureDate,
      departureTime,
      seat: col(r, "Seat"),
      seatType: mapOpenFlightsSeat(col(r, "Seat_Type")),
      cabinClass: mapOpenFlightsClass(col(r, "Class")),
      reason: mapOpenFlightsReason(col(r, "Reason")),
      notes: col(r, "Note"),
      source: "openflights",
    };

    const unknownCodes = [!fromAirport && fromRaw, !toAirport && toRaw].filter(Boolean);
    const warning = unknownCodes.length > 0
      ? `Unknown airport: ${unknownCodes.join(", ")}; no route available`
      : undefined;
    rows.push({ rowIndex: i, selected: true, warning, leg });
  }

  return {
    format: "openflights",
    rows,
    importedCount: rows.filter((r) => r.leg && r.selected).length,
    skippedCount: rows.filter((r) => r.skippedReason).length,
    warningCount: rows.filter((r) => r.warning).length,
    pnrStrippedCount: 0,
  };
}

/**
 * Export user's flight legs in OpenFlights CSV rev 0.41 format so users can take their data anywhere.
 */
export function exportToOpenFlightsCsv(legs: JourneyLeg[]): string {
  const header = [
    "Date",
    "From",
    "To",
    "Flight_Number",
    "Airline",
    "Distance",
    "Duration",
    "Seat",
    "Seat_Type",
    "Class",
    "Reason",
    "Plane",
    "Registration",
    "Trip",
    "Note",
  ].join(",");

  const seatMap: Record<SeatType, string> = { window: "W", aisle: "A", middle: "M" };
  const classMap: Record<CabinClass, string> = {
    first: "F",
    business: "C",
    premium_economy: "P",
    economy: "Y",
    private: "F",
  };
  const reasonMap: Record<FlightReason, string> = {
    business: "B",
    leisure: "L",
    crew: "C",
    other: "O",
  };

  const lines = legs
    .filter((l) => l.mode === "flight")
    .map((l) => {
      const dateStr = l.departureTime ? `${l.departureDate} ${l.departureTime}` : l.departureDate;
      const miles = l.distanceKm > 0 ? Math.round(l.distanceKm / MILES_TO_KM) : "";
      return [
        dateStr,
        l.originCode,
        l.divertedToCode || l.destinationCode,
        l.serviceNumber || "",
        l.carrierName || l.carrierCode || "",
        miles,
        formatDurationMinutes(flightDurationMin(l)),
        l.seat || "",
        l.seatType ? seatMap[l.seatType] : "",
        l.cabinClass ? classMap[l.cabinClass] : "",
        l.reason ? reasonMap[l.reason] : "",
        l.equipment || "",
        l.registration || "",
        "",
        l.notes || "",
      ]
        .map(escapeCsvCell)
        .join(",");
    });

  return "\uFEFF" + [header, ...lines].join("\r\n");
}
