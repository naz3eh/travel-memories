import { AIRLINE_OPTIONS, airlineKey, flightDesignator } from "./airlines";
import { computeFlightDistanceKm, findAirport } from "./airports";
import type { JourneyLeg } from "./types";

export interface ManualFlightInput {
  originCode: string;
  destinationCode: string;
  departureDate: string;
  flightNumber?: string;
  carrierCode?: string;
  equipment?: string;
  returnFlight?: {
    departureDate: string;
    flightNumber?: string;
  };
}

function isDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const timestamp = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value;
}

function carrierName(code?: string) {
  return AIRLINE_OPTIONS.find((option) => option.value === code)?.label.replace(/\s+\([A-Z0-9]+\)$/, "");
}

function serviceDetails(flightNumber?: string, selectedCarrier?: string) {
  const serviceNumber = flightNumber?.trim().toUpperCase().replace(/\s+/g, " ");
  const designator = flightDesignator(serviceNumber);
  const code = selectedCarrier?.trim().toUpperCase() ||
    (designator?.carrier ? airlineKey(designator.carrier) : undefined);
  return { serviceNumber: serviceNumber || undefined, carrierCode: code, carrierName: carrierName(code) };
}

export function buildManualFlightLegs(input: ManualFlightInput): JourneyLeg[] | null {
  const origin = findAirport(input.originCode);
  const destination = findAirport(input.destinationCode);
  if (!origin || !destination || !isDate(input.departureDate)) return null;
  if (input.returnFlight && (!isDate(input.returnFlight.departureDate) ||
      input.returnFlight.departureDate < input.departureDate)) return null;

  const outboundId = `manual-${crypto.randomUUID()}`;
  const outboundDetails = serviceDetails(input.flightNumber, input.carrierCode);
  const outbound: JourneyLeg = {
    id: outboundId,
    mode: "flight",
    originCode: origin.iata,
    originName: origin.city,
    originCountryCode: origin.countryCode,
    originLat: origin.lat,
    originLng: origin.lng,
    destinationCode: destination.iata,
    destinationName: destination.city,
    destinationCountryCode: destination.countryCode,
    destinationLat: destination.lat,
    destinationLng: destination.lng,
    ...outboundDetails,
    equipment: input.equipment?.trim() || undefined,
    distanceKm: computeFlightDistanceKm(origin.iata, destination.iata),
    departureDate: input.departureDate,
    source: "manual",
  };

  if (!input.returnFlight) return [outbound];

  const returnDetails = serviceDetails(input.returnFlight.flightNumber);
  const returning: JourneyLeg = {
    id: `${outboundId}-return`,
    mode: "flight",
    originCode: destination.iata,
    originName: destination.city,
    originCountryCode: destination.countryCode,
    originLat: destination.lat,
    originLng: destination.lng,
    destinationCode: origin.iata,
    destinationName: origin.city,
    destinationCountryCode: origin.countryCode,
    destinationLat: origin.lat,
    destinationLng: origin.lng,
    ...returnDetails,
    distanceKm: computeFlightDistanceKm(destination.iata, origin.iata),
    departureDate: input.returnFlight.departureDate,
    source: "manual",
  };
  return [outbound, returning];
}
