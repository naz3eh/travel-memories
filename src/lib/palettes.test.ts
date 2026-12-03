import { describe, expect, it } from "vitest";
import { PALETTES, PALETTE_STYLES, getPreviewPalette, resolvePalette, type PaletteId } from "./palettes";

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

describe("released palette", () => {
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

  it("resolves every request to the released palette", () => {
    for (const value of ["a", "b", "c", "invalid", null, undefined]) {
      expect(resolvePalette(value)).toBe("c");
    }
    expect(getPreviewPalette()).toBe("c");
  });
});
