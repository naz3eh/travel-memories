import { describe, expect, it } from "vitest";
import { buildManualFlightLegs } from "../manual-flight";

describe("buildManualFlightLegs", () => {
  it("builds a route from selected airports with optional airline details", () => {
    const legs = buildManualFlightLegs({
      originCode: "JFK",
      destinationCode: "LHR",
      departureDate: "2026-11-20",
      flightNumber: "AA 100",
    });

    expect(legs).toHaveLength(1);
    expect(legs?.[0]).toMatchObject({
      mode: "flight",
      originCode: "JFK",
      destinationCode: "LHR",
      serviceNumber: "AA 100",
      carrierCode: "AA",
      departureDate: "2026-11-20",
      source: "manual",
    });
  });

  it("adds a return leg only with its explicitly supplied date", () => {
    const legs = buildManualFlightLegs({
      originCode: "JFK",
      destinationCode: "LHR",
      departureDate: "2026-11-20",
      flightNumber: "AA100",
      returnFlight: { departureDate: "2026-11-30", flightNumber: "BA117" },
    });

    expect(legs).toHaveLength(2);
    expect(legs?.[1]).toMatchObject({
      originCode: "LHR",
      destinationCode: "JFK",
      serviceNumber: "BA117",
      carrierCode: "BA",
      departureDate: "2026-11-30",
      source: "manual",
    });
  });

  it("rejects unknown airports and invalid dates", () => {
    expect(buildManualFlightLegs({
      originCode: "???",
      destinationCode: "LHR",
      departureDate: "2026-11-20",
    })).toBeNull();
    expect(buildManualFlightLegs({
      originCode: "JFK",
      destinationCode: "LHR",
      departureDate: "2026-02-30",
    })).toBeNull();
  });

  it("rejects a return date before the outbound flight", () => {
    expect(buildManualFlightLegs({
      originCode: "JFK",
      destinationCode: "LHR",
      departureDate: "2026-11-20",
      returnFlight: { departureDate: "2026-11-19" },
    })).toBeNull();
  });
});
