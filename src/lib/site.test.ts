import { describe, expect, it } from "vitest";
import { resolveSiteUrl, SITE_HOST, SITE_URL, siteUrl } from "./site";

describe("site URL", () => {
  it("falls back to the production domain", () => {
    expect(resolveSiteUrl(undefined)).toBe("https://passport.naz3eh.com");
    expect(resolveSiteUrl("  ")).toBe("https://passport.naz3eh.com");
    expect(resolveSiteUrl("not a url")).toBe("https://passport.naz3eh.com");
    expect(SITE_URL).toBe("https://passport.naz3eh.com");
    expect(SITE_HOST).toBe("passport.naz3eh.com");
  });

  it("uses only the origin of a configured value", () => {
    expect(resolveSiteUrl(" https://preview.example/some/path/ ")).toBe("https://preview.example");
  });

  it("builds absolute URLs on that origin", () => {
    expect(siteUrl("/@sam/card?palette=c").href).toBe("https://passport.naz3eh.com/@sam/card?palette=c");
  });
});
