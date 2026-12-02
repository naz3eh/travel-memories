import { findAirport } from "./airports";
import { getCountryByCode } from "./countries";
import { flightDurationMin } from "./flight-stats";
import { airportLocalDate, arrivalClock, flightInstant } from "./importers/flight-time";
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

export function getFlightArrivalCountry(leg: JourneyLeg): CountryInfo | undefined {
  const destination = leg.divertedToCode || leg.destinationCode;
  const airport = findAirport(destination);
  return getCountryByCode(airport?.countryCode ??
    (airportKey(destination) === airportKey(leg.destinationCode) ? leg.destinationCountryCode : undefined));
}

export function getFlightCountryCount(legs: readonly JourneyLeg[]): number {
  const countries = new Set<string>();
  for (const leg of legs) {
    if (leg.mode !== "flight") continue;
    const originCountry = leg.originCountryCode ?? findAirport(leg.originCode)?.countryCode;
    const arrivalCountry = getFlightArrivalCountry(leg)?.code;
    if (originCountry) countries.add(originCountry.toUpperCase());
    if (arrivalCountry) countries.add(arrivalCountry);
  }
  return countries.size;
}

export function getLandedCountries(
  legs: readonly JourneyLeg[], homeCountryCode: string, visitedCountries: readonly VisitedCountry[],
  now: Date = new Date(),
): LandedCountry[] {
  const excluded = new Set([homeCountryCode, ...visitedCountries.map((entry) => entry.countryCode)]
    .map((code) => code.toUpperCase()));
  const flights = legs.filter((leg) => leg.mode === "flight" && !leg.isHidden)
    .sort((a, b) => a.departureDate.localeCompare(b.departureDate));
  const departures = new Map<string, number[]>();
  for (const [index, leg] of flights.entries()) {
    const key = airportKey(leg.originCode);
    const bucket = departures.get(key);
    if (bucket) bucket.push(index);
    else departures.set(key, [index]);
  }
  const arrivals = new Map<string, LandedCountry>();
  for (const [index, leg] of flights.entries()) {
    const destination = leg.divertedToCode || leg.destinationCode;
    const airport = findAirport(destination);
    const country = getFlightArrivalCountry(leg);
    if (!country || excluded.has(country.code)) continue;

    const arrival = landingClock(leg, airport);
    if (leg.departureDate > airportLocalDate(now, findAirport(leg.originCode)) ||
        arrival.date > airportLocalDate(now, airport)) continue;
    const year = Number(arrival.date.slice(0, 4));
    const layover = departures.get(airportKey(destination))?.some((nextIndex) => {
      const next = flights[nextIndex];
      if (next === leg) return false;
      if (!arrival.time || !next.departureTime) {
        return nextIndex > index && next.departureDate === arrival.date;
      }
      const arrived = `${arrival.date}T${arrival.time}`;
      const departed = `${next.departureDate}T${next.departureTime}`;
      const arrivalInstant = flightInstant(arrived, airport);
      const departureInstant = flightInstant(departed, airport);
      const elapsed = arrivalInstant !== undefined && departureInstant !== undefined
        ? departureInstant - arrivalInstant
        : Date.parse(`${departed}Z`) - Date.parse(`${arrived}Z`);
      return elapsed >= 0 && elapsed <= 24 * HOUR_MS;
    }) ?? false;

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

export function getEligibleLandedCountriesForImport(
  importedLegs: readonly JourneyLeg[], resultingLegs: readonly JourneyLeg[],
  homeCountryCode: string, visitedCountries: readonly VisitedCountry[], now: Date = new Date(),
): { code: string; year: number }[] {
  const importedCountries = new Set(getLandedCountries(importedLegs, homeCountryCode, visitedCountries, now)
    .filter(({ layoverOnly }) => !layoverOnly)
    .map(({ country }) => country.code));
  if (!importedCountries.size) return [];

  return getLandedCountries(resultingLegs, homeCountryCode, visitedCountries, now)
    .filter(({ country, layoverOnly }) => !layoverOnly && importedCountries.has(country.code))
    .map(({ country, visitYear }) => ({ code: country.code, year: visitYear }));
}
