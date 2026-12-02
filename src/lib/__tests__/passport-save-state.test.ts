import { describe, expect, it } from "vitest";
import type { TravellerPassportData } from "@/lib/types";
import { retryPassportSnapshot, rollbackPassportSnapshot } from "@/lib/passport-save-state";

function passport(username: string): TravellerPassportData {
  return {
    profile: {
      id: "owner", username, displayName: username, homeCountryCode: "JP", bio: "", coverColor: "sand",
      visibility: "private", countTerritories: false, hideExactDates: false, leaderboardOptIn: false,
      preferredAlbumView: "passport", themeMode: "day",
    },
    visitedCountries: [], stamps: [], memories: [], legs: [], landBorders: [],
  };
}

describe("passport save rollback and retry", () => {
  it("rolls back a failed create and retries the same snapshot with its stable row IDs", () => {
    const next = {
      ...passport("new-handle"),
      legs: [{ id: "0aaa0000-0000-4000-8000-000000000003", mode: "flight" as const, originCode: "NRT", destinationCode: "HND",
        distanceKm: 0, departureDate: "2025-10-02", source: "flighty" as const }],
      stamps: [{ id: "0aaa0000-0000-4000-8000-000000000004", countryCode: "JP", kind: "generated" as const, direction: "entry" as const,
        portOfEntry: "JP" }],
    };

    const failed = rollbackPassportSnapshot(null, next);
    expect(failed.visible).toBeNull();
    expect(failed.failed.routeRecovery).toBe(true);
    const retry = retryPassportSnapshot(failed.failed);
    expect(retry).toBe(next);
    expect(retry.legs[0].id).toBe("0aaa0000-0000-4000-8000-000000000003");
    expect(retry.stamps[0].id).toBe("0aaa0000-0000-4000-8000-000000000004");
  });

  it("rolls failed renames back to the durable handle and marks the route for recovery", () => {
    const previous = passport("old-handle");
    const next = passport("new-handle");
    const failed = rollbackPassportSnapshot(previous, next);

    expect(failed.visible?.profile.username).toBe("old-handle");
    expect(failed.failed.routeRecovery).toBe(true);
    expect(retryPassportSnapshot(failed.failed).profile.username).toBe("new-handle");
  });
});
