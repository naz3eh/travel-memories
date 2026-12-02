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
    expect(cleanHandleAlternatives("nazeeh.xyz")).toEqual(["nazeeh.xyz.travels", "nazeeh_xyz", "nazeeh.xyz.journal"]);
  });
});
