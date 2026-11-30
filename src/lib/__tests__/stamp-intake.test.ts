import { describe, expect, it } from "vitest";
import {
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
});
