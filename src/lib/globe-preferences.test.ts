import { expect, it } from "vitest";
import { prefersStaticGlobe } from "./globe-preferences";

it("uses the static globe for reduced motion, data saving, or the V3 low-end hardware thresholds", () => {
  expect(prefersStaticGlobe({ reducedMotion: true, deviceMemory: 8, hardwareConcurrency: 8 })).toBe(true);
  expect(prefersStaticGlobe({ reducedMotion: false, saveData: true })).toBe(true);
  expect(prefersStaticGlobe({ reducedMotion: false, deviceMemory: 2, hardwareConcurrency: 8 })).toBe(true);
  expect(prefersStaticGlobe({ reducedMotion: false, deviceMemory: 8, hardwareConcurrency: 2 })).toBe(true);
});

it("keeps the interactive globe eligible when hardware is capable or its limits are not reported", () => {
  expect(prefersStaticGlobe({ reducedMotion: false, deviceMemory: 4, hardwareConcurrency: 4 })).toBe(false);
  expect(prefersStaticGlobe({ reducedMotion: false })).toBe(false);
});
