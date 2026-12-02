import { describe, expect, it } from "vitest";
import { runInNewContext } from "node:vm";
import { PALETTES, PALETTE_BOOTSTRAP, PALETTE_STYLES, resolvePalette, type PaletteId } from "./palettes";

function luminance(hex: string) {
  const rgb = hex.slice(1).match(/../g)!.map(part => {
    const value = parseInt(part, 16) / 255;
    return value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4;
  });
  return rgb[0] * .2126 + rgb[1] * .7152 + rgb[2] * .0722;
}
function contrast(a: string, b: string) {
  const values = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (values[0] + .05) / (values[1] + .05);
}

describe("warm preview palettes", () => {
  for (const id of Object.keys(PALETTES) as PaletteId[]) {
    for (const theme of ["day", "night"] as const) {
      it(`${id}/${theme} keeps small UI text, buttons and foil at AA contrast`, () => {
        const t = PALETTES[id][theme];
        for (const surface of [t.paper, t.paperElevated, t.paperWarm, t.paperStage, t.skyTop, t.skyMiddle, t.skyHorizon]) {
          for (const foreground of [t.ink, t.muted, t.accentText]) {
            expect(contrast(foreground, surface), `${foreground} on ${surface}`).toBeGreaterThanOrEqual(4.5);
          }
        }
        for (const fill of [t.accent, t.accentHover]) expect(contrast(t.buttonInk, fill)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(t.coverFoil, t.cover)).toBeGreaterThanOrEqual(4.5);
        expect(PALETTE_STYLES).toContain(`/assets/palettes/v1/${id}-${theme}-globe.webp`);
      });
    }
  }

  it("chooses a validated palette before first paint and retains it through internal links", () => {
    for (const [query, saved, blocked, expected] of [
      ["?palette=b", "c", false, "b"], ["?palette=c", null, true, "c"],
      ["", "b", false, "b"], ["?palette=invalid", "c", false, "a"],
      ["", null, true, "a"],
    ] as const) {
      const document = { documentElement: { dataset: {} as Record<string, string> } };
      const storage = { value: saved as string | null };
      runInNewContext(PALETTE_BOOTSTRAP, {
        document, URLSearchParams, location: { search: query },
        sessionStorage: {
          getItem() { if (blocked) throw new Error("blocked"); return storage.value; },
          setItem(_key: string, value: string) { if (blocked) throw new Error("blocked"); storage.value = value; },
        },
      });
      expect(document.documentElement.dataset.palette).toBe(expected);
      if (!blocked) expect(storage.value).toBe(expected);
    }
    expect(resolvePalette("A")).toBe("a");
    expect(resolvePalette(null)).toBe("a");
  });
});
