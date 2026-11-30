import { airlineKey } from "./airlines";
import { computeFlightDistanceKm, findAirport } from "./airports";
import type { JourneyLeg } from "./types";

export function flightDistanceKm(leg: JourneyLeg): number {
  return Number.isFinite(leg.distanceKm) && leg.distanceKm > 0
    ? leg.distanceKm
    : computeFlightDistanceKm(leg.originCode, leg.divertedToCode || leg.destinationCode);
}

export function flightDurationMin(leg: JourneyLeg): number | undefined {
  const minutes = leg.durationMin;
  return minutes !== undefined && Number.isSafeInteger(minutes) && minutes > 0 ? minutes : undefined;
}

export function summarizeFlights(legs: JourneyLeg[]) {
  const airports = new Set<string>();
  const countries = new Set<string>();
  const airlines = new Set<string>();
  let totalKm = 0;
  let totalMinutes = 0;
  let flightsWithDuration = 0;
  let longest: JourneyLeg | undefined;

  for (const leg of legs) {
    const destinationCode = leg.divertedToCode || leg.destinationCode;
    for (const code of [leg.originCode, destinationCode]) {
      const airport = findAirport(code);
      if (code.trim()) airports.add(airport?.iata ?? code.trim().toUpperCase());
    }
    const originCountry = leg.originCountryCode || findAirport(leg.originCode)?.countryCode;
    const destinationCountry = findAirport(destinationCode)?.countryCode ||
      (!leg.divertedToCode || leg.divertedToCode === leg.destinationCode ? leg.destinationCountryCode : undefined);
    if (originCountry) countries.add(originCountry.toUpperCase());
    if (destinationCountry) countries.add(destinationCountry.toUpperCase());
    const airline = airlineKey(leg.carrierCode, leg.carrierName);
    if (airline) airlines.add(airline);

    const distance = flightDistanceKm(leg);
    totalKm += distance;
    if (distance > (longest ? flightDistanceKm(longest) : 0)) longest = leg;
    const duration = flightDurationMin(leg);
    if (duration !== undefined) {
      totalMinutes += duration;
      flightsWithDuration += 1;
    }
  }

  return {
    totalFlights: legs.length,
    totalKm: Math.round(totalKm),
    earthLaps: Math.round((totalKm / 40075) * 100) / 100,
    totalMinutes,
    flightsWithDuration,
    airportsCount: airports.size,
    countriesCount: countries.size,
    airlinesCount: airlines.size,
    longest,
  };
}
