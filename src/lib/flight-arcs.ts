import { Vector3 } from "three";
import { findAirport } from "./airports";
import type { JourneyLeg } from "./types";

export function latLonToUnitVec3(lat: number, lon: number): Vector3 {
  const a = (lat * Math.PI) / 180;
  const b = (lon * Math.PI) / 180;
  return new Vector3(Math.cos(a) * Math.cos(b), Math.sin(a), -Math.cos(a) * Math.sin(b));
}

export function collectFlightArcs(legs: JourneyLeg[], limit = 64) {
  const endpoints = new Map<string, Vector3>();
  const routes = new Map<string, Vector3[]>();
  for (const leg of legs) {
    if (routes.size >= limit) break;
    if (leg.isHidden || leg.mode !== "flight") continue;
    const origin = findAirport(leg.originCode);
    const destination = findAirport(leg.divertedToCode || leg.destinationCode);
    const originCode = origin?.iata ?? leg.originCode;
    const destinationCode = destination?.iata ?? (leg.divertedToCode || leg.destinationCode);
    const key = [originCode, destinationCode].sort().join("|");
    if (routes.has(key)) continue;

    const fromLat = origin?.lat ?? leg.originLat;
    const fromLng = origin?.lng ?? leg.originLng;
    const destinationCoordsMatch = !leg.divertedToCode || leg.divertedToCode === leg.destinationCode;
    const toLat = destination?.lat ?? (destinationCoordsMatch ? leg.destinationLat : undefined);
    const toLng = destination?.lng ?? (destinationCoordsMatch ? leg.destinationLng : undefined);
    if (fromLat == null || fromLng == null || toLat == null || toLng == null ||
        ![fromLat, fromLng, toLat, toLng].every(Number.isFinite) ||
        Math.abs(fromLat) > 90 || Math.abs(toLat) > 90 || Math.abs(fromLng) > 180 || Math.abs(toLng) > 180) continue;

    const a = latLonToUnitVec3(fromLat, fromLng);
    const b = latLonToUnitVec3(toLat, toLng);
    const angle = a.angleTo(b);
    if (angle < 1e-7) continue;
    const axis = new Vector3().crossVectors(a, b);
    if (axis.lengthSq() < 1e-14) {
      axis.crossVectors(a, Math.abs(a.y) > 0.9 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0));
    }
    axis.normalize();
    const lift = Math.min(0.11, angle * 0.085);
    const points = Array.from({ length: 45 }, (_, index) => {
      const t = index / 44;
      return (index === 44 ? b.clone() : a.clone().applyAxisAngle(axis, angle * t))
        .multiplyScalar(1.007 + lift * Math.sin(Math.PI * t));
    });
    routes.set(key, points);
    endpoints.set(originCode, a);
    endpoints.set(destinationCode, b);
  }
  return { endpoints, routes };
}
