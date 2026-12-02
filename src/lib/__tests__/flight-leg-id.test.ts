import { describe, expect, it } from "vitest";
import { databaseGeneratedStampId, databaseSafeLegId } from "../flight-leg-id";
import type { JourneyLeg } from "../types";

const leg = (id: string, extra: Partial<JourneyLeg> = {}): JourneyLeg => ({
  id, mode: "flight", originCode: "MIA", destinationCode: "SJU", departureDate: "2025-10-02",
  distanceKm: 0, source: "openflights", ...extra,
});

describe("database-safe flight IDs", () => {
  it("preserves staged UUIDs", () => {
    const staged = "f350fbb0-7c82-4eb9-8df4-cae122422077";
    expect(databaseSafeLegId("profile-a", leg(staged))).toBe(staged);
  });

  it("normalizes parser IDs deterministically and scopes them to the profile", () => {
    const parsed = leg("of-2-2025-10-02-MIA-SJU-BA123-09:30");
    const id = databaseSafeLegId("profile-a", parsed);
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
    expect(databaseSafeLegId("profile-a", parsed)).toBe(id);
    expect(databaseSafeLegId("profile-b", parsed)).not.toBe(id);
  });

  it("uses the source external ID when a reimport refreshes parser metadata", () => {
    const first = leg("flighty-old-row-id", { source: "flighty", externalId: "flight-abc" });
    const refreshed = leg("flighty-new-row-id", { source: "flighty", externalId: "flight-abc" });
    expect(databaseSafeLegId("profile-a", refreshed)).toBe(databaseSafeLegId("profile-a", first));
  });

  it("keeps generated country stamp IDs stable across retries", () => {
    const id = databaseGeneratedStampId("profile-a", "gb");
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
    expect(databaseGeneratedStampId("profile-a", "GB")).toBe(id);
    expect(databaseGeneratedStampId("profile-b", "GB")).not.toBe(id);
  });
});
