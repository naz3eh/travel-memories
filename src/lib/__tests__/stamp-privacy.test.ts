import { describe, expect, it } from "vitest";
import {
  applyBackgroundCleanup,
  applyPixelRedaction,
  detectMrzZonesFromPixels,
  detectSensitiveTextPatterns,
  getCroppedRedactions,
  mergeDetectedRedactions,
  rotateStampRect,
  stripExifFromJpegBytes,
} from "../stamp-privacy";

function syntheticMrzProbe(
  width: number, start: number, lineCount = 2, stripes = false,
  { bandWidth = 548, strokeWidth = 3, rowScale = 3, linePitch = 34 } = {},
) {
  const height = Math.round(width * 2 / 3);
  const rgba = new Uint8ClampedArray(width * height * 4).fill(255);
  const glyphs = [
    [0b10001, 0b10001, 0b01110, 0b00100, 0b01110, 0b10001, 0b10001],
    [0b00100, 0b01010, 0b10001, 0b10001, 0b11111, 0b10001, 0b10001],
    [0b00011, 0b00110, 0b01100, 0b11000, 0b01100, 0b00110, 0b00011],
  ];

  for (let y = 0; y < height; y++) {
    const localY = Math.floor(y * 600 / width) - start;
    if (localY < 0 || localY >= linePitch * lineCount || localY % linePitch >= 7 * rowScale) continue;
    const row = Math.floor(localY % linePitch / rowScale);
    const line = Math.floor(localY / linePitch);
    for (let x = Math.ceil(26 * width / 600); x < width * (26 + bandWidth) / 600; x++) {
      const localX = Math.floor(x * 600 / width) - 26;
      if (localX < 0) continue;
      const cellWidth = 5 * strokeWidth + 1;
      const cellX = localX % cellWidth;
      const column = Math.floor(localX / cellWidth);
      const glyph = glyphs[(column + line) % glyphs.length];
      if (stripes ? localX % 12 >= 4 : cellX >= cellWidth - 1 ||
        !(glyph[row] & (1 << (4 - Math.floor(cellX / strokeWidth))))) continue;
      const index = (y * width + x) * 4;
      rgba.fill(25, index, index + 3);
    }
  }
  return { rgba, width, height };
}

describe("Stamp privacy & pixel redaction pipeline", () => {
  it("keeps manual and previously detected boxes when a different band is detected after rotation", () => {
    const manual = { id: "manual", x: 0.1, y: 0.1, width: 0.2, height: 0.3 };
    const band = { id: "auto-mrz-band", x: 0.02, y: 0.8, width: 0.96, height: 0.1, autoDetected: true };
    const rotated = rotateStampRect(band, 90);
    const existing = [manual, rotated];
    const boxes = mergeDetectedRedactions(existing, [band, band]);
    expect(boxes).toEqual([manual, rotated, { ...band, id: "auto-mrz-band-1" }]);
    expect(mergeDetectedRedactions(boxes, [band])).toBe(boxes);
  });

  it("does not add an empty detection or duplicate geometry with a different ID", () => {
    const manual = { id: "manual", x: 0.1, y: 0.8, width: 0.8, height: 0.1 };
    const existing = [manual];
    expect(mergeDetectedRedactions(existing, [])).toBe(existing);
    expect(mergeDetectedRedactions(existing, [
      { ...manual, id: "auto-mrz-band", y: 0.8 + Number.EPSILON, autoDetected: true },
    ])).toBe(existing);
  });

  it("rotates boxes both ways in normalized image coordinates and preserves their metadata", () => {
    const region = { id: "mrz", x: 0.125, y: 0.5, width: 0.75, height: 0.25, autoDetected: true };
    const clockwise = rotateStampRect(region, 90);
    expect(clockwise).toEqual({ ...region, x: 0.25, y: 0.125, width: 0.25, height: 0.75 });
    expect(rotateStampRect(region, -90)).toEqual({ ...region, x: 0.5, y: 0.125, width: 0.25, height: 0.75 });
    expect(rotateStampRect(clockwise, -90)).toEqual(region);
    expect([1, 2, 3, 4].reduce((box) => rotateStampRect(box, 90), region)).toEqual(region);
  });

  it("bakes only the visible part of a rotated redaction into the crop", () => {
    const region = rotateStampRect({ id: "inside", x: 0.125, y: 0.5, width: 0.5, height: 0.5 }, 90);
    const outside = { id: "outside", x: 0.75, y: 0, width: 0.25, height: 1 };
    const boxes = getCroppedRedactions([region, outside], { x: 0.25, y: 0.25, width: 0.5, height: 0.5 });
    expect(boxes).toEqual([{ id: "inside", x: 0, y: 0, width: 0.5, height: 0.75 }]);

    const pixels = new Uint8ClampedArray(4 * 4 * 4).fill(30);
    const redacted = applyPixelRedaction(pixels, 4, 4, boxes, "solid");
    const pixelAt = (x: number, y: number) => Array.from(redacted.slice((y * 4 + x) * 4, (y * 4 + x + 1) * 4));
    expect(pixelAt(1, 2)).toEqual([239, 229, 214, 255]);
    expect(pixelAt(2, 2)).toEqual([30, 30, 30, 30]);
    expect(pixelAt(1, 3)).toEqual([30, 30, 30, 30]);
  });

  it("returns no redactions for an empty list or degenerate crop", () => {
    expect(getCroppedRedactions([], { x: 0, y: 0, width: 1, height: 1 })).toEqual([]);
    expect(getCroppedRedactions(
      [{ id: "full", x: 0, y: 0, width: 1, height: 1 }],
      { x: 0, y: 0, width: 0, height: 1 },
    )).toEqual([]);
  });

  it("bakes irreversible mosaic redaction directly into RGBA pixels", () => {
    const width = 40;
    const height = 40;
    const rgba = new Uint8ClampedArray(width * height * 4);
    // Draw a crisp high-contrast alternating checkerboard in the sensitive region (top-left 20x20)
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = (y * width + x) * 4;
        const isBlack = (x + y) % 2 === 0;
        const val = isBlack ? 10 : 240;
        rgba[idx] = val;
        rgba[idx + 1] = val;
        rgba[idx + 2] = val;
        rgba[idx + 3] = 255;
      }
    }

    const redacted = applyPixelRedaction(
      rgba,
      width,
      height,
      [{ id: "r1", x: 0, y: 0, width: 0.5, height: 0.5 }],
      "mosaic",
      10,
    );

    // Inside redacted block (0..9, 0..9), all pixels should be averaged to ~125 (destroying original text detail)
    expect(redacted[0]).toBeGreaterThan(100);
    expect(redacted[0]).toBeLessThan(150);
    expect(redacted[0]).toBe(redacted[4]);

    // Outside redacted region (x=30, y=30), original pixel remains untouched
    const outsideIdx = (30 * width + 30) * 4;
    expect(redacted[outsideIdx]).toBe(rgba[outsideIdx]);
  });

  it("supports solid warm-paper redaction bars", () => {
    const rgba = new Uint8ClampedArray(10 * 10 * 4).fill(20);
    const redacted = applyPixelRedaction(
      rgba,
      10,
      10,
      [{ id: "s1", x: 0, y: 0.5, width: 1, height: 0.5 }],
      "solid",
    );
    const bottomIdx = (7 * 10 + 5) * 4;
    expect(redacted[bottomIdx]).toBe(239);
    expect(redacted[bottomIdx + 1]).toBe(229);
    expect(redacted[bottomIdx + 2]).toBe(214);
    expect(redacted[bottomIdx + 3]).toBe(255);
  });

  it("clears pale neutral paper while preserving colored stamp ink", () => {
    // Pixel 0: pale cream paper (245, 240, 232, 255)
    // Pixel 1: red stamp ink (175, 45, 40, 255)
    const rgba = new Uint8ClampedArray([245, 240, 232, 255, 175, 45, 40, 255]);
    const cleaned = applyBackgroundCleanup(rgba, 212);
    expect(cleaned[3]).toBe(0); // paper cleared
    expect(cleaned[7]).toBe(255); // ink preserved
  });

  it("detects synthetic MRZ dark text bands at the bottom of a passport page", () => {
    const width = 120;
    const height = 100;
    const rgba = new Uint8ClampedArray(width * height * 4).fill(245);
    // Paint two low-resolution character bands with varied strokes.
    for (const row of [80, 81, 82, 83, 84, 89, 90, 91, 92, 93]) {
      for (let x = 4; x < width - 4; x++) {
        const idx = (row * width + x) * 4;
        const dark = (x + (row % 3 === 0 && x % 2 === 0 ? 1 : 0)) % 3 === 0;
        const v = dark ? 25 : 240;
        rgba[idx] = v;
        rgba[idx + 1] = v;
        rgba[idx + 2] = v;
        rgba[idx + 3] = 255;
      }
    }

    const zones = detectMrzZonesFromPixels(rgba, width, height);
    expect(zones).toHaveLength(1);
    expect(zones[0].autoDetected).toBe(true);
    expect(zones[0].y).toBeGreaterThan(0.7);
    expect(zones[0].height).toBeGreaterThan(0.08);
  });

  it.each([
    { width: 600, start: 329, lines: 2, position: "bottom" },
    { width: 4032, start: 329, lines: 2, position: "bottom" },
    { width: 600, start: 146, lines: 3, position: "mid-page" },
  ])("suggests a $lines-line $position band in a $width px photo", ({ width, start, lines }) => {
    const probe = syntheticMrzProbe(width, start, lines);
    const zones = detectMrzZonesFromPixels(probe.rgba, width, probe.height);
    expect(zones).toHaveLength(1);
    expect(zones[0].y).toBeCloseTo((start - 11) / 400, 1);
    expect(zones[0].y + zones[0].height).toBeGreaterThanOrEqual((start + 34 * (lines - 1) + 21) / 400);
  });

  it("finds the MRZ below a nearby line of wide printed text", () => {
    const { rgba, width, height } = syntheticMrzProbe(600, 329);
    const heading = syntheticMrzProbe(600, 309, 1);
    rgba.set(heading.rgba.subarray(309 * width * 4, 317 * width * 4), 309 * width * 4);

    const zones = detectMrzZonesFromPixels(rgba, width, height);
    expect(zones).toHaveLength(1);
    expect(zones[0].y).toBeGreaterThanOrEqual(317 / height);
    expect(zones[0].y + zones[0].height).toBeGreaterThanOrEqual(384 / height);
  });

  it.each([
    { extraStart: 256, extraHeight: 21, ambiguous: false },
    { extraStart: 248, extraHeight: 18, ambiguous: false },
    { extraStart: 248, extraHeight: 21, ambiguous: true },
  ])("protects all three MRZ lines with qualifying text below at row $extraStart ($extraHeight px tall)", ({
    extraStart, extraHeight, ambiguous,
  }) => {
    const start = 146;
    const { rgba, width, height } = syntheticMrzProbe(600, start, 3);
    const extra = syntheticMrzProbe(600, extraStart, 1);
    rgba.set(extra.rgba.subarray(extraStart * width * 4, (extraStart + extraHeight) * width * 4), extraStart * width * 4);

    const zones = detectMrzZonesFromPixels(rgba, width, height);
    expect(zones).toHaveLength(1);
    expect(zones[0].y).toBeLessThanOrEqual(start / height);
    const end = zones[0].y + zones[0].height;
    expect(end).toBeGreaterThanOrEqual((start + 2 * 34 + 21) / height);
    if (ambiguous) expect(end).toBeGreaterThanOrEqual((extraStart + extraHeight) / height);
    else expect(end).toBeLessThan(extraStart / height);
  });

  it("does not suggest regular stripes even when arranged in two MRZ-sized lines", () => {
    const { rgba, width, height } = syntheticMrzProbe(600, 329, 2, true);
    expect(detectMrzZonesFromPixels(rgba, width, height)).toEqual([]);
  });

  it.each([210, 240])("suggests an MRZ covering only %i of 600 pixels in width", (bandWidth) => {
    const { rgba, width, height } = syntheticMrzProbe(600, 146, 2, false, { bandWidth, strokeWidth: 2 });
    const zones = detectMrzZonesFromPixels(rgba, width, height);
    expect(zones).toHaveLength(1);
    expect(zones[0].y).toBeLessThanOrEqual(146 / height);
    expect(zones[0].y + zones[0].height).toBeGreaterThanOrEqual(201 / height);
  });

  it("does not suggest narrow regular stripes", () => {
    const { rgba, width, height } = syntheticMrzProbe(600, 146, 2, true, { bandWidth: 240 });
    expect(detectMrzZonesFromPixels(rgba, width, height)).toEqual([]);
  });

  it.each([{ lines: 2, linePitch: 17 }, { lines: 3, linePitch: 11 }])(
    "suggests a $lines-line compact MRZ with seven pixel rows per line",
    ({ lines, linePitch }) => {
      const start = 146;
      const { rgba, width, height } = syntheticMrzProbe(600, start, lines, false, { rowScale: 1, linePitch });
      const zones = detectMrzZonesFromPixels(rgba, width, height);
      expect(zones).toHaveLength(1);
      expect(zones[0].y).toBeLessThanOrEqual(start / height);
      expect(zones[0].y + zones[0].height).toBeGreaterThanOrEqual((start + linePitch * (lines - 1) + 7) / height);
    },
  );

  it("does not suggest a zone without usable pixels", () => {
    expect(detectMrzZonesFromPixels(new Uint8ClampedArray(), 0, 0)).toEqual([]);
    expect(detectMrzZonesFromPixels(new Uint8ClampedArray(), 600, 400)).toEqual([]);
  });

  it("detects MRZ chevrons and passport numbers in text", () => {
    const mrzWarnings = detectSensitiveTextPatterns("P<INDRIVERS<<SAM<<<<<<<<<<<<<<");
    expect(mrzWarnings.length).toBeGreaterThan(0);

    const numWarnings = detectSensitiveTextPatterns("Passport Z4829103 issued");
    expect(numWarnings.some((w) => w.includes("passport number"))).toBe(true);

    expect(detectSensitiveTextPatterns("Kyoto cedar lanterns")).toHaveLength(0);
  });

  it("strips EXIF APP1 and COM segments from JPEG bytes while keeping SOI + SOS payload", () => {
    // Construct a minimal synthetic JPEG:
    // SOI (FF D8) + APP1 EXIF (FF E1, len 00 08, "Exif\0\0") + COM (FF FE, len 00 05, "GPS") + SOS (FF DA, data) + EOI (FF D9)
    const jpeg = new Uint8Array([
      0xff, 0xd8,
      0xff, 0xe1, 0x00, 0x08, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00,
      0xff, 0xfe, 0x00, 0x05, 0x47, 0x50, 0x53,
      0xff, 0xda, 0x01, 0x02, 0x03,
      0xff, 0xd9,
    ]);

    const stripped = stripExifFromJpegBytes(jpeg);
    expect(stripped[0]).toBe(0xff);
    expect(stripped[1]).toBe(0xd8);
    // APP1 (0xE1) and COM (0xFE) must be gone
    expect(stripped).toEqual(new Uint8Array([0xff, 0xd8, 0xff, 0xda, 0x01, 0x02, 0x03, 0xff, 0xd9]));
  });
});
