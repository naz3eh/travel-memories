import { afterEach, describe, expect, it, vi } from "vitest";
import {
  applyUploadedMemoryPhotos, centerCrop, DEMO_MEMORY_PHOTO, fitLongEdge, isMemoryPhotoStoragePath, MEMORY_PHOTO_FORMAT_ERROR,
  MEMORY_PHOTO_SIZE_ERROR, memoryDisplaySrc, memoryPhotoPath, memoryPhotoSrc, parseImageDataUrl, validateMemoryPhoto,
} from "./memory-photo";
import type { Memory, TravellerPassportData } from "./types";

afterEach(() => vi.unstubAllEnvs());

describe("memory photo rules", () => {
  it("accepts JPEG, PNG, WebP and HEIC up to 15 MB, with a friendly message otherwise", () => {
    const file = (type: string, name = "photo", size = 1000) => ({ type, name, size });
    for (const type of ["image/jpeg", "image/png", "image/webp", "image/heic", "image/HEIF"]) {
      expect(validateMemoryPhoto(file(type))).toBeNull();
    }
    expect(validateMemoryPhoto(file("", "IMG_0001.HEIC"))).toBeNull();
    expect(validateMemoryPhoto(file("image/gif"))).toBe(MEMORY_PHOTO_FORMAT_ERROR);
    expect(validateMemoryPhoto(file("application/pdf"))).toBe(MEMORY_PHOTO_FORMAT_ERROR);
    expect(validateMemoryPhoto(file("image/jpeg", "empty", 0))).toBe(MEMORY_PHOTO_FORMAT_ERROR);
    expect(validateMemoryPhoto(file("image/jpeg", "big", 15 * 1024 * 1024 + 1))).toBe(MEMORY_PHOTO_SIZE_ERROR);
  });

  it("crops to the 16:10 card frame and caps the long edge at 1600px", () => {
    expect(centerCrop(4000, 3000)).toEqual({ x: 0, y: 250, width: 4000, height: 2500 });
    expect(centerCrop(4000, 1000)).toEqual({ x: 1200, y: 0, width: 1600, height: 1000 });
    expect(fitLongEdge(4032, 3024)).toEqual({ width: 1600, height: 1200 });
    expect(fitLongEdge(3024, 4032)).toEqual({ width: 1200, height: 1600 });
    expect(fitLongEdge(800, 600)).toEqual({ width: 800, height: 600 });
  });

  it("stores photos under the owner's memories folder with a content hash", () => {
    const image = parseImageDataUrl("data:image/webp;base64,UklGRg==")!;
    expect(image).toMatchObject({ mime: "image/webp", extension: "webp" });
    const path = memoryPhotoPath("owner-id", "memory-id", image.bytes, image.extension);
    expect(path).toMatch(/^owner-id\/memories\/memory-id-[0-9a-f]{12}\.webp$/);
    expect(memoryPhotoPath("owner-id", "memory-id", image.bytes, "webp")).toBe(path);
    expect(parseImageDataUrl("data:image/jpeg;base64,/9j/")?.extension).toBe("jpg");
    expect(parseImageDataUrl("data:image/gif;base64,R0lG")).toBeNull();
  });

  it("serves stored paths from the public bucket and leaves other values as they are", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://project.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon");
    expect(isMemoryPhotoStoragePath("owner/memories/a-1.webp")).toBe(true);
    expect(memoryPhotoSrc("owner/memories/a b-1.webp"))
      .toBe("https://project.supabase.co/storage/v1/object/public/memories-photos/owner/memories/a%20b-1.webp");
    expect(memoryPhotoSrc("data:image/jpeg;base64,/9j/")).toBe("data:image/jpeg;base64,/9j/");
    expect(memoryPhotoSrc("/assets/samples/kyoto.jpg")).toBe("/assets/samples/kyoto.jpg");
    expect(memoryPhotoSrc(undefined)).toBeUndefined();
  });

  it("shows the sample photo only on demo passports", () => {
    expect(memoryDisplaySrc({}, "demo-sam")).toBe(DEMO_MEMORY_PHOTO);
    expect(memoryDisplaySrc({}, "0aaa0000-0000-4000-8000-000000000001")).toBeUndefined();
    expect(memoryDisplaySrc({ photoUrl: "/assets/samples/other.jpg" }, "demo-sam")).toBe("/assets/samples/other.jpg");
  });

  it("swaps uploaded data URLs for paths, keeping shared memory objects shared", () => {
    const picked: Memory = { id: "m1", serialNumber: 1, title: "Golden Gate", placeName: "SF", countryCode: "US", note: "", photoUrl: "data:image/webp;base64,AA==" };
    const repicked: Memory = { ...picked, photoUrl: "data:image/webp;base64,BB==" };
    const base = { memories: [picked] } as TravellerPassportData;
    const cache = new Map<Memory, Memory>();
    const uploads = [{ id: "m1", from: picked.photoUrl!, path: "owner/memories/m1-abc.webp" }];
    const saved = applyUploadedMemoryPhotos(base, uploads, cache);
    const live = applyUploadedMemoryPhotos({ ...base }, uploads, cache);
    expect(saved.memories[0].photoUrl).toBe("owner/memories/m1-abc.webp");
    expect(live.memories[0]).toBe(saved.memories[0]);
    // A newer pick made while the upload ran is left for the next save.
    expect(applyUploadedMemoryPhotos({ memories: [repicked] } as TravellerPassportData, uploads, cache).memories[0]).toBe(repicked);
  });
});
