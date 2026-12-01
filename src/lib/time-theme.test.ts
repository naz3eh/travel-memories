import { describe, expect, it } from "vitest";
import { runInNewContext } from "node:vm";
import { resolveTimeTheme, THEME_BOOTSTRAP } from "./time-theme";

describe("time-of-day preference", () => {
  it("defaults at the local dawn/dusk boundaries and respects either saved theme", () => {
    expect([0, 6, 7, 18, 19, 23].map(hour => resolveTimeTheme(null, hour))).toEqual(["night", "night", "day", "day", "night", "night"]);
    expect(resolveTimeTheme("day", 23)).toBe("day");
    expect(resolveTimeTheme("night", 12)).toBe("night");
    expect(resolveTimeTheme("invalid", 12)).toBe("day");
  });
  it("paints the correct theme before hydration, including blocked storage", () => {
    for (const [hour, saved, blocked, expected] of [[12, null, false, "day"], [23, null, true, "night"], [12, "night", false, "night"], [23, "day", false, "day"]] as const) {
      const document = { documentElement: { dataset: {} as Record<string, string> } };
      runInNewContext(THEME_BOOTSTRAP, { document, Date: class { getHours() { return hour; } }, localStorage: { getItem() { if (blocked) throw new Error("blocked"); return saved; } } });
      expect(document.documentElement.dataset.theme).toBe(expected);
    }
  });
  it("keeps a device's manual selection when an account finishes loading", () => {
    expect(resolveTimeTheme("night", 12, "day")).toBe("night");
    expect(resolveTimeTheme("day", 23, "night")).toBe("day");
    expect(resolveTimeTheme(null, 12, "night")).toBe("night");
    expect(resolveTimeTheme(null, 23, "day")).toBe("day");
  });
});
