import { describe, expect, it } from "vitest";
import { cleanHandleAlternatives, emailAliasHandle, isPassportHandle } from "./passport-handle";
import { googleProfileDefaults } from "./onboarding-defaults";

describe("email-alias handles", () => {
  it("uses the email local part, not display name or random digits", () => {
    expect(googleProfileDefaults({ id: "1234", email: "Nazeeh.XYZ@gmail.com", user_metadata: { full_name: "Different Name" } }).username).toBe("nazeeh.xyz");
    expect(emailAliasHandle("..Éva+travel..@example.com")).toBe("evatravel");
    expect(emailAliasHandle(`${"a".repeat(29)}.extra@example.com`)).toBe("a".repeat(29));
  });
  it.each(["a", "nazeeh.xyz", "traveller_2024", "some.one_2"])("accepts %s without treating numbers as generated provenance", handle => {
    expect(isPassportHandle(handle)).toBe(true);
  });
  it.each([".name", "name.", "a/b", "some-name", "a".repeat(31), "name\n"])("rejects %j", handle => {
    expect(isPassportHandle(handle)).toBe(false);
  });
  it("offers clean suffixes without random numbers", () => {
    expect(cleanHandleAlternatives("nazeeh.xyz")).toEqual(["nazeeh_xyz", "nazeeh_travels", "nazeeh.journal"]);
  });
  it("suggests name-based handles, never digits, when the alias is taken", () => {
    expect(cleanHandleAlternatives("vraj_desai", "Vraj Desai")).toEqual(["vraj.desai", "vraj_travels", "vraj.journal"]);
    for (const [taken, name] of [["shripawar0411", "shriraj pawar"], ["traveller_2024", ""], ["a1582730", "Zoë 2 Smith-Jones"], ["vraj", "विराज"]]) {
      const suggestions = cleanHandleAlternatives(taken, name);
      expect(suggestions.length).toBeGreaterThan(0);
      for (const handle of suggestions) {
        expect(handle).not.toMatch(/\d/);
        expect(handle).not.toBe(taken);
        expect(isPassportHandle(handle)).toBe(true);
      }
    }
    expect(cleanHandleAlternatives("shripawar0411", "shriraj pawar")).toEqual(["shriraj.pawar", "shriraj_pawar", "shripawar", "shriraj_travels"]);
  });
});
