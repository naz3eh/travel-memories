import { sha256 } from "@noble/hashes/sha256";
import { bytesToHex } from "@noble/hashes/utils";
import { airlineKey } from "./airlines";
import type { JourneyLeg } from "./types";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function stableDatabaseUuid(identity: readonly string[]): string {
  const bytes = sha256(JSON.stringify(identity)).slice(0, 16);
  bytes[6] = (bytes[6] & 0x0f) | 0x80;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytesToHex(bytes);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function databaseSafeLegId(userId: string, leg: JourneyLeg): string {
  if (UUID_PATTERN.test(leg.id)) return leg.id;

  const identity = leg.externalId ? `external:${leg.externalId}` : `id:${leg.id}`;
  const scopedIdentity = ["travel-memories-leg", userId, leg.source, leg.mode, identity];
  if (!leg.externalId && leg.source === "openflights" && leg.mode === "flight") {
    const carrier = airlineKey(leg.carrierCode, leg.carrierName);
    if (carrier) scopedIdentity.push(`carrier:${carrier}`);
  }
  return stableDatabaseUuid(scopedIdentity);
}

export function databaseGeneratedStampId(userId: string, countryCode: string): string {
  return stableDatabaseUuid(["travel-memories-generated-stamp", userId, countryCode.toUpperCase()]);
}
