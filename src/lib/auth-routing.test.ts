import { describe, expect, it } from "vitest";
import { postSignInPath, safeNextPath } from "./auth-routing";

describe("post-sign-in routing", () => {
  it("opens countries for new/empty passports and the returning owner's passport", () => {
    expect(postSignInPath(null, false)).toBe("/onboarding/countries");
    expect(postSignInPath("name", false)).toBe("/onboarding/countries");
    expect(postSignInPath("nazeeh.xyz", true)).toBe("/@nazeeh.xyz");
    expect(postSignInPath("name", true, "/onboarding?edit=1")).toBe("/onboarding?edit=1");
  });
  it.each(["https://evil.example", "//evil.example", "/\\evil.example", "/%2f%2fevil.example", "/foo/..//evil.example", "/%2e%2e//evil.example", "/auth/callback", "/%61uth/continue", "/", "/bad%0apath"])("rejects unsafe or looping next values: %s", value => {
    expect(safeNextPath(value)).toBeNull();
  });
  it("keeps a valid same-site destination and its query", () => {
    expect(safeNextPath("/@nazeeh.xyz/vs/@sam?palette=a#places")).toBe("/@nazeeh.xyz/vs/@sam?palette=a#places");
  });
});
