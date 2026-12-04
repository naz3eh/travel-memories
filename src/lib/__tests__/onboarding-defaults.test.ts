import { describe, expect, it } from "vitest";
import { guessHomeCountry, localeHomeCountry } from "../onboarding-defaults";

describe("home country guess", () => {
  it.each([
    ["Asia/Kolkata", "IN"], ["Asia/Calcutta", "IN"], ["Asia/Dubai", "AE"], ["America/New_York", "US"],
    ["Europe/London", "GB"], ["Asia/Saigon", "VN"], ["Asia/Ho_Chi_Minh", "VN"], ["Australia/Sydney", "AU"],
  ])("uses the timezone first: %s → %s, even with an en-US browser", (zone, country) => {
    expect(guessHomeCountry(zone, "en-US")).toBe(country);
  });

  it("falls back to an explicit locale region when the timezone names no country", () => {
    expect(guessHomeCountry("Etc/UTC", "en-IN")).toBe("IN");
    expect(guessHomeCountry(undefined, "de-DE")).toBe("DE");
    expect(guessHomeCountry("Not/A_Zone", "fr-FR")).toBe("FR");
  });

  it("never reads en-US or a bare language as a home country", () => {
    expect(guessHomeCountry("Etc/UTC", "en-US")).toBe("");
    expect(guessHomeCountry(undefined, "en")).toBe("");
    expect(localeHomeCountry("en-US")).toBe("");
    expect(localeHomeCountry("es-US")).toBe("US");
  });
});
