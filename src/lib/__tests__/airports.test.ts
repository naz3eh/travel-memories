import { describe, expect, it } from "vitest";
import { findAirport, recentAirportCodes } from "../airports";
import { buildManualFlightLegs } from "../manual-flight";

describe("airport options", () => {
  it("exposes curated local airport names for search", () => {
    expect(findAirport("LHR")?.name).toBe("London Heathrow");
  });

  it("orders visible flight airports from most recent to oldest", () => {
    const older = buildManualFlightLegs({
      originCode: "BOM",
      destinationCode: "LHR",
      departureDate: "2026-10-20",
    })![0]!;
    const recent = buildManualFlightLegs({
      originCode: "JFK",
      destinationCode: "LHR",
      departureDate: "2026-11-20",
    })![0]!;
    const hidden = {
      ...buildManualFlightLegs({
        originCode: "NRT",
        destinationCode: "BOM",
        departureDate: "2026-12-01",
      })![0]!,
      isHidden: true,
    };

    expect(recentAirportCodes([older, hidden, recent])).toEqual(["JFK", "LHR", "BOM"]);
  });
});
