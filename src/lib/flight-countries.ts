import { findAirport } from "./airports";
import { getCountryByCode } from "./countries";
import { flightDurationMin } from "./flight-stats";
import { arrivalClock, flightInstant } from "./importers/flight-time";
import type { CountryInfo, JourneyLeg, VisitedCountry } from "./types";

interface LandedCountry {
  country: CountryInfo;
  landings: number;
  firstYear: number;
  visitYear: number;
  layoverOnly: boolean;
}

const HOUR_MS = 3_600_000;
const airportKey = (code: string) => findAirport(code)?.iata ?? code.trim().toUpperCase();

function landingClock(leg: JourneyLeg, airport: ReturnType<typeof findAirport>) {
  if (leg.arrivalDate) return { date: leg.arrivalDate, time: leg.arrivalTime };
  const minutes = flightDurationMin(leg);
  const inferred = leg.departureTime && minutes
    ? arrivalClock(`${leg.departureDate}T${leg.departureTime}`, minutes, findAirport(leg.originCode), airport)
    : undefined;
  return { date: inferred?.slice(0, 10) ?? leg.departureDate, time: leg.arrivalTime };
}

export function getLandedCountries(
  legs: readonly JourneyLeg[], homeCountryCode: string, visitedCountries: readonly VisitedCountry[],
): LandedCountry[] {
  const excluded = new Set([homeCountryCode, ...visitedCountries.map((entry) => entry.countryCode)]
    .map((code) => code.toUpperCase()));
  const flights = legs.filter((leg) => leg.mode === "flight" && !leg.isHidden).sort((a, b) =>
    a.departureDate.localeCompare(b.departureDate) ||
    (a.departureTime ?? "").localeCompare(b.departureTime ?? ""),
  );
  const arrivals = new Map<string, LandedCountry>();
  for (const [index, leg] of flights.entries()) {
    const destination = leg.divertedToCode || leg.destinationCode;
    const airport = findAirport(destination);
    const country = getCountryByCode(airport?.countryCode ??
      (airportKey(destination) === airportKey(leg.destinationCode) ? leg.destinationCountryCode : undefined));
    if (!country || excluded.has(country.code)) continue;

    const arrival = landingClock(leg, airport);
    const year = Number(arrival.date.slice(0, 4));
    const next = flights[index + 1];
    let layover = false;
    if (next && airportKey(next.originCode) === airportKey(destination)) {
      if (!arrival.time || !next.departureTime) {
        layover = next.departureDate === arrival.date;
      } else {
        const arrived = `${arrival.date}T${arrival.time}`;
        const departed = `${next.departureDate}T${next.departureTime}`;
        const arrivalInstant = flightInstant(arrived, airport);
        const departureInstant = flightInstant(departed, airport);
        const elapsed = arrivalInstant !== undefined && departureInstant !== undefined
          ? departureInstant - arrivalInstant
          : Date.parse(`${departed}Z`) - Date.parse(`${arrived}Z`);
        layover = elapsed >= 0 && elapsed <= 24 * HOUR_MS;
      }
    }

    const candidate = arrivals.get(country.code);
    if (!candidate) {
      arrivals.set(country.code, { country, landings: 1, firstYear: year, visitYear: year, layoverOnly: layover });
      continue;
    }
    candidate.landings += 1;
    candidate.firstYear = Math.min(candidate.firstYear, year);
    if (!layover) {
      candidate.visitYear = candidate.layoverOnly ? year : Math.min(candidate.visitYear, year);
      candidate.layoverOnly = false;
    } else if (candidate.layoverOnly) {
      candidate.visitYear = candidate.firstYear;
    }
  }
  return [...arrivals.values()].sort((a, b) => a.country.name.localeCompare(b.country.name));
}
