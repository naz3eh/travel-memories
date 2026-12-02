import type { JourneyLeg, Stamp, VisitedCountry } from "./types";

interface DatedCountryVisit {
  countryCode: string;
  date: string;
}

export function getMostRecentVisitedCountryCode(
  visitedCountries: VisitedCountry[],
  stamps: Stamp[],
  legs: JourneyLeg[],
): string {
  const visitedCountryCodes = new Set(visitedCountries
    .filter((country) => country.status === "visited")
    .map((country) => country.countryCode.toUpperCase()));
  const datedVisits: DatedCountryVisit[] = [
    ...stamps.flatMap((stamp) => stamp.stampedDate && visitedCountryCodes.has(stamp.countryCode.toUpperCase())
      ? [{ countryCode: stamp.countryCode, date: stamp.stampedDate }]
      : []),
    ...legs.flatMap((leg) => {
      const countryCode = leg.destinationCountryCode;
      if (!countryCode || !visitedCountries.some((country) =>
        country.countryCode.toUpperCase() === countryCode.toUpperCase() && country.status === "visited")) {
        return [];
      }
      return [{ countryCode, date: leg.arrivalDate || leg.departureDate }];
    }),
  ].filter((visit) => /^\d{4}-\d{2}-\d{2}$/.test(visit.date) && visit.countryCode.trim());

  const mostRecentDatedVisit = datedVisits.reduce<DatedCountryVisit | null>((latest, visit) =>
    !latest || visit.date >= latest.date ? visit : latest, null);

  const visitedWithYears = visitedCountries.filter((country) =>
    country.status === "visited" && Number.isInteger(country.visitYear) && country.countryCode.trim());
  const mostRecentYear = visitedWithYears.reduce<VisitedCountry | null>((latest, country) =>
    !latest || (country.visitYear ?? 0) >= (latest.visitYear ?? 0) ? country : latest, null);

  if (mostRecentDatedVisit && (!mostRecentYear || Number(mostRecentDatedVisit.date.slice(0, 4)) >= (mostRecentYear.visitYear ?? 0))) {
    return mostRecentDatedVisit.countryCode.toUpperCase();
  }
  if (mostRecentYear) return mostRecentYear.countryCode.toUpperCase();

  return [...visitedCountries].reverse().find((country) => country.status === "visited" && country.countryCode.trim())
    ?.countryCode.toUpperCase() ?? "";
}
