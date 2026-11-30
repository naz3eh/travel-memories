import { describe, expect, it, vi } from "vitest";
import {
  decodeStampPhoto,
  getStampWorkingSize,
  STAMP_PHOTO_MAX_BYTES,
  STAMP_PHOTO_READ_ERROR,
  validateStampPhoto,
} from "../stamp-intake";

describe("stamp photo intake", () => {
  it.each(["image/jpeg", "image/png", "image/webp"])("accepts %s up to 25 MB", (type) => {
    expect(validateStampPhoto({ name: "stamp", size: STAMP_PHOTO_MAX_BYTES, type })).toBeNull();
  });

  it("falls back to a supported extension only when MIME is unavailable", () => {
    expect(validateStampPhoto({ name: "stamp.JPG", size: 1, type: "" })).toBeNull();
    expect(validateStampPhoto({ name: "stamp.HEIC", size: 1, type: "" })).toBe(STAMP_PHOTO_READ_ERROR);
    expect(validateStampPhoto({ name: "stamp.jpg", size: 1, type: "image/heic" })).toBe(STAMP_PHOTO_READ_ERROR);
  });

  it("rejects empty and oversized photos", () => {
    expect(validateStampPhoto({ name: "stamp.jpg", size: 0, type: "image/jpeg" })).toBe(STAMP_PHOTO_READ_ERROR);
    expect(validateStampPhoto({
      name: "stamp.webp", size: STAMP_PHOTO_MAX_BYTES + 1, type: "image/webp",
    })).toContain("over 25 MB");
  });

  it("fits landscape and portrait photos without upscaling", () => {
    expect(getStampWorkingSize(4000, 3000)).toEqual({ width: 2400, height: 1800 });
    expect(getStampWorkingSize(3024, 4032)).toEqual({ width: 1800, height: 2400 });
    expect(getStampWorkingSize(900, 620)).toEqual({ width: 900, height: 620 });
  });

  it.each(["loaded", "empty", "error"] as const)("handles a %s image decode", async (outcome) => {
    class TestImage {
      naturalWidth = outcome === "empty" ? 0 : 900;
      naturalHeight = 620;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;

      set src(_src: string) {
        queueMicrotask(() => outcome === "error" ? this.onerror?.() : this.onload?.());
      }
    }

    vi.stubGlobal("Image", TestImage);
    try {
      const pending = decodeStampPhoto("data:image/jpeg;base64,fixture");
      if (outcome === "loaded") await expect(pending).resolves.toBeInstanceOf(TestImage);
      else await expect(pending).rejects.toThrow(STAMP_PHOTO_READ_ERROR);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
