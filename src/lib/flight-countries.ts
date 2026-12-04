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
  connectionUncertain: boolean;
}

interface LandedArrival {
  leg: JourneyLeg;
  country: CountryInfo;
  year: number;
  layoverOnly: boolean;
  connectionUncertain: boolean;
}

const HOUR_MS = 3_600_000;
const airportKey = (code: string) => findAirport(code)?.iata ?? code.trim().toUpperCase();

function landingClock(leg: JourneyLeg, airport: ReturnType<typeof findAirport>) {
  const minutes = flightDurationMin(leg);
  const inferred = leg.departureTime && minutes
    ? arrivalClock(`${leg.departureDate}T${leg.departureTime}`, minutes, findAirport(leg.originCode), airport)
    : undefined;
  return {
    date: leg.arrivalDate ?? inferred?.slice(0, 10) ?? leg.departureDate,
    time: leg.arrivalTime || inferred?.slice(11, 16),
  };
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

function getLandedArrivals(
  legs: readonly JourneyLeg[], homeCountryCode: string, visitedCountries: readonly VisitedCountry[],
  now: Date = new Date(),
): LandedArrival[] {
  const excluded = new Set([homeCountryCode, ...visitedCountries.map((entry) => entry.countryCode)]
    .map((code) => code.toUpperCase()));
  const flights = legs.filter((leg) => leg.mode === "flight" && !leg.isHidden)
    .sort((a, b) => a.departureDate.localeCompare(b.departureDate));
  const departures = new Map<string, JourneyLeg[]>();
  for (const leg of flights) {
    const key = airportKey(leg.originCode);
    const bucket = departures.get(key);
    if (bucket) bucket.push(leg);
    else departures.set(key, [leg]);
  }
  const arrivals: LandedArrival[] = [];
  for (const leg of flights) {
    const destination = leg.divertedToCode || leg.destinationCode;
    const airport = findAirport(destination);
    const country = getFlightArrivalCountry(leg);
    if (!country || excluded.has(country.code)) continue;

    const arrival = landingClock(leg, airport);
    if (leg.departureDate > airportLocalDate(now, findAirport(leg.originCode)) ||
        arrival.date > airportLocalDate(now, airport)) continue;
    const year = Number(arrival.date.slice(0, 4));
    let layoverOnly = false;
    let connectionUncertain = false;
    for (const next of departures.get(airportKey(destination)) ?? []) {
      if (next === leg) continue;
      if (arrival.time && next.departureTime) {
        const arrived = `${arrival.date}T${arrival.time}`;
        const departed = `${next.departureDate}T${next.departureTime}`;
        const arrivalInstant = flightInstant(arrived, airport);
        const departureInstant = flightInstant(departed, airport);
        const elapsed = arrivalInstant !== undefined && departureInstant !== undefined
          ? departureInstant - arrivalInstant
          : Date.parse(`${departed}Z`) - Date.parse(`${arrived}Z`);
        if (elapsed >= 0 && elapsed <= 24 * HOUR_MS) {
          layoverOnly = true;
          break;
        }
        continue;
      }
      if (next.departureDate !== arrival.date) continue;

      const legDeparture = leg.departureTime
        ? flightInstant(`${leg.departureDate}T${leg.departureTime}`, findAirport(leg.originCode))
        : undefined;
      const nextDeparture = next.departureTime
        ? flightInstant(`${next.departureDate}T${next.departureTime}`, findAirport(next.originCode))
        : undefined;
      if (legDeparture !== undefined && nextDeparture !== undefined && nextDeparture <= legDeparture) continue;
      connectionUncertain = true;
    }

    arrivals.push({ leg, country, year, layoverOnly, connectionUncertain: !layoverOnly && connectionUncertain });
  }
  return arrivals;
}

function summarizeLandedArrivals(arrivals: readonly LandedArrival[]): LandedCountry[] {
  const countries = new Map<string, {
    country: CountryInfo;
    landings: number;
    firstYear: number;
    visitYear: number;
    uncertainYear?: number;
    hasKnownVisit: boolean;
    hasUncertainArrival: boolean;
  }>();
  for (const { country, year, layoverOnly, connectionUncertain } of arrivals) {
    const knownVisit = !layoverOnly && !connectionUncertain;
    const candidate = countries.get(country.code);
    if (!candidate) {
      countries.set(country.code, {
        country, landings: 1, firstYear: year, visitYear: year,
        uncertainYear: connectionUncertain ? year : undefined,
        hasKnownVisit: knownVisit, hasUncertainArrival: connectionUncertain,
      });
      continue;
    }
    candidate.landings += 1;
    candidate.firstYear = Math.min(candidate.firstYear, year);
    if (connectionUncertain) {
      candidate.uncertainYear = candidate.uncertainYear === undefined
        ? year
        : Math.min(candidate.uncertainYear, year);
    }
    if (knownVisit) {
      candidate.visitYear = candidate.hasKnownVisit ? Math.min(candidate.visitYear, year) : year;
      candidate.hasKnownVisit = true;
    }
    candidate.hasUncertainArrival ||= connectionUncertain;
  }
  return [...countries.values()]
    .map(({ country, landings, firstYear, visitYear, uncertainYear, hasKnownVisit, hasUncertainArrival }) => ({
      country, landings, firstYear, visitYear: hasKnownVisit ? visitYear : uncertainYear ?? firstYear,
      layoverOnly: !hasKnownVisit && !hasUncertainArrival,
      connectionUncertain: !hasKnownVisit && hasUncertainArrival,
    }))
    .sort((a, b) => a.country.name.localeCompare(b.country.name));
}

export function getLandedCountries(
  legs: readonly JourneyLeg[], homeCountryCode: string, visitedCountries: readonly VisitedCountry[],
  now: Date = new Date(),
): LandedCountry[] {
  return summarizeLandedArrivals(getLandedArrivals(legs, homeCountryCode, visitedCountries, now));
}

/**
 * Countries flown to (not layover-only or uncertain connections) that aren't in
 * visitedCountries yet. Home is never one: flights there stay in the log and
 * flight stats, but never add a visited country or stamp.
 */
export function getMissingFlightCountries(
  legs: readonly JourneyLeg[], homeCountryCode: string, visitedCountries: readonly VisitedCountry[],
  now: Date = new Date(),
): { code: string; year: number }[] {
  return getLandedCountries(legs, homeCountryCode, visitedCountries, now)
    .filter(({ layoverOnly, connectionUncertain }) => !layoverOnly && !connectionUncertain)
    .map(({ country, visitYear }) => ({ code: country.code, year: visitYear }));
}

export function getEligibleLandedCountriesForImport(
  importedLegs: readonly JourneyLeg[], resultingLegs: readonly JourneyLeg[],
  homeCountryCode: string, visitedCountries: readonly VisitedCountry[], now: Date = new Date(),
): { code: string; year: number }[] {
  const importedIds = new Set(importedLegs.map((leg) => leg.id));
  if (!importedIds.size) return [];
  const arrivals = getLandedArrivals(resultingLegs, homeCountryCode, visitedCountries, now);
  const importedNonLayoverCountries = new Set(arrivals
    .filter(({ leg, layoverOnly, connectionUncertain }) =>
      importedIds.has(leg.id) && !layoverOnly && !connectionUncertain)
    .map(({ country }) => country.code));
  if (!importedNonLayoverCountries.size) return [];

  return summarizeLandedArrivals(arrivals)
    .filter(({ country }) => importedNonLayoverCountries.has(country.code))
    .map(({ country, visitYear }) => ({ code: country.code, year: visitYear }));
}
