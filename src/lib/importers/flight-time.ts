import type { AirportInfo } from "../airports";
import airportTimezones from "../airport-timezones.generated.json";

export const COUNTRY_ZONES: Record<string, string> = {
  AE: "Asia/Dubai", AT: "Europe/Vienna", BD: "Asia/Dhaka", BE: "Europe/Brussels",
  BH: "Asia/Bahrain", BT: "Asia/Thimphu", CH: "Europe/Zurich", CL: "America/Santiago",
  CN: "Asia/Shanghai", CO: "America/Bogota", CR: "America/Costa_Rica", CZ: "Europe/Prague",
  DE: "Europe/Berlin", DK: "Europe/Copenhagen", EC: "America/Guayaquil", EG: "Africa/Cairo",
  ES: "Europe/Madrid", ET: "Africa/Addis_Ababa", FI: "Europe/Helsinki", FJ: "Pacific/Fiji",
  FR: "Europe/Paris", GB: "Europe/London", GE: "Asia/Tbilisi", GR: "Europe/Athens",
  HK: "Asia/Hong_Kong", HR: "Europe/Zagreb", HU: "Europe/Budapest", IE: "Europe/Dublin",
  IL: "Asia/Jerusalem", IN: "Asia/Kolkata", IS: "Atlantic/Reykjavik", IT: "Europe/Rome",
  JO: "Asia/Amman", JP: "Asia/Tokyo", KE: "Africa/Nairobi", KH: "Asia/Phnom_Penh",
  KR: "Asia/Seoul", KW: "Asia/Kuwait", KZ: "Asia/Almaty", LK: "Asia/Colombo",
  MA: "Africa/Casablanca", MU: "Indian/Mauritius", MV: "Indian/Maldives", MY: "Asia/Kuala_Lumpur",
  NL: "Europe/Amsterdam", NO: "Europe/Oslo", NP: "Asia/Kathmandu", NZ: "Pacific/Auckland",
  OM: "Asia/Muscat", PA: "America/Panama", PE: "America/Lima", PH: "Asia/Manila",
  PK: "Asia/Karachi", PL: "Europe/Warsaw", PT: "Europe/Lisbon", QA: "Asia/Qatar",
  RW: "Africa/Kigali", SA: "Asia/Riyadh", SE: "Europe/Stockholm", SG: "Asia/Singapore",
  TH: "Asia/Bangkok", TR: "Europe/Istanbul", TW: "Asia/Taipei", TZ: "Africa/Dar_es_Salaam",
  UZ: "Asia/Tashkent", VN: "Asia/Ho_Chi_Minh", ZA: "Africa/Johannesburg",
};

const AIRPORT_ZONES: Record<string, string> = {
  ATL: "America/New_York", BOS: "America/New_York", EWR: "America/New_York",
  IAD: "America/New_York", JFK: "America/New_York", LGA: "America/New_York", MIA: "America/New_York",
  BUR: "America/Los_Angeles", LAX: "America/Los_Angeles", SEA: "America/Los_Angeles",
  SFO: "America/Los_Angeles", STS: "America/Los_Angeles",
  DFW: "America/Chicago", ORD: "America/Chicago", DEN: "America/Denver", HNL: "Pacific/Honolulu",
  YVR: "America/Vancouver", YYZ: "America/Toronto", YUL: "America/Toronto",
  MEX: "America/Mexico_City", CUN: "America/Cancun", GRU: "America/Sao_Paulo",
  GIG: "America/Sao_Paulo", EZE: "America/Argentina/Buenos_Aires",
  DPS: "Asia/Makassar", CGK: "Asia/Jakarta",
  BNE: "Australia/Brisbane", MEL: "Australia/Melbourne", PER: "Australia/Perth", SYD: "Australia/Sydney",
};

const formatters = new Map<string, Intl.DateTimeFormat>();
const catalogZones = new Map(airportTimezones.flatMap(([zone, codes]) =>
  codes.split(" ").map((code) => [code, zone] as const),
));

function localTimeAsUtc(timestamp: number, zone: string): number {
  let formatter = formatters.get(zone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-GB", {
      timeZone: zone, year: "numeric", month: "numeric", day: "numeric",
      hour: "numeric", minute: "numeric", second: "numeric", hourCycle: "h23",
    });
    formatters.set(zone, formatter);
  }
  const parts = Object.fromEntries(formatter.formatToParts(timestamp).map(({ type, value }) => [type, Number(value)]));
  return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
}

function airportZone(airport?: AirportInfo): string | undefined {
  return airport && (catalogZones.get(airport.iata) || AIRPORT_ZONES[airport.iata] || COUNTRY_ZONES[airport.countryCode]);
}

export function airportLocalDate(now: Date, airport?: AirportInfo): string {
  const zone = airportZone(airport);
  return (zone ? new Date(localTimeAsUtc(now.getTime(), zone)) : now).toISOString().slice(0, 10);
}

export function flightInstant(raw: string, airport?: AirportInfo): number | undefined {
  const match = raw.match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:[0-5]\d)(:[0-5]\d)?(Z|[+-]\d{2}:?\d{2})?$/);
  if (!match) return undefined;
  const [, date, time, seconds = ":00", offset] = match;
  const nominal = Date.parse(`${date}T${time}${seconds}Z`);
  if (!Number.isFinite(nominal) || new Date(nominal).toISOString().slice(0, 16) !== `${date}T${time}`) return undefined;
  if (offset) {
    const instant = Date.parse(`${date}T${time}${seconds}${offset}`);
    return Number.isFinite(instant) ? instant : undefined;
  }
  const zone = airportZone(airport);
  if (!zone) return undefined;

  const day = 86_400_000;
  const candidates = new Set([nominal - day, nominal + day].map((sample) =>
    nominal - (localTimeAsUtc(sample, zone) - sample),
  ).filter((instant) => localTimeAsUtc(instant, zone) === nominal));
  // Omit nonexistent or ambiguous local times at daylight-saving transitions.
  return candidates.size === 1 ? [...candidates][0] : undefined;
}

export function arrivalClock(
  departure: string, minutes: number, origin?: AirportInfo, destination?: AirportInfo,
): string | undefined {
  const start = flightInstant(departure, origin);
  const zone = airportZone(destination);
  if (start === undefined || !zone) return undefined;
  const date = new Date(localTimeAsUtc(start + minutes * 60_000, zone));
  return Number.isFinite(date.getTime()) ? date.toISOString().slice(0, 16) : undefined;
}

export function flightDurationMinutes(
  departure: string, arrival: string, origin?: AirportInfo, destination?: AirportInfo,
): number | undefined {
  const start = flightInstant(departure, origin);
  const end = flightInstant(arrival, destination);
  if (start === undefined || end === undefined) return undefined;
  const minutes = Math.round((end - start) / 60_000);
  return minutes > 0 ? minutes : undefined;
}
