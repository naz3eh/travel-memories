import { sha256 } from "@noble/hashes/sha256";
import { bytesToHex } from "@noble/hashes/utils";
import { getSupabaseConfiguration } from "@/lib/supabase/environment";
import type { Memory, TravellerPassportData } from "@/lib/types";

// Memory photos are processed in the browser, uploaded to `memories-photos` and
// stored in `memories.photo_url` as a storage path. A freshly picked photo (or a
// legacy row) holds an image data URL until the next account save uploads it.

export const MEMORY_PHOTO_BUCKET = "memories-photos";
export const MEMORY_PHOTO_ACCEPT = "image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif";
export const MEMORY_PHOTO_MAX_BYTES = 15 * 1024 * 1024;
export const MEMORY_PHOTO_MAX_EDGE = 1600;
export const MEMORY_PHOTO_QUALITY = 0.82;
/** The memory card's photo frame (16:10). */
export const MEMORY_PHOTO_ASPECT = 16 / 10;
export const MEMORY_PHOTO_FORMAT_ERROR = "Please choose a JPEG or PNG.";
export const MEMORY_PHOTO_SIZE_ERROR = "This photo is over 15 MB. Please choose a smaller one.";
/** Shown on demo passports only; real memories without a photo get a designed placeholder. */
export const DEMO_MEMORY_PHOTO = "/assets/samples/kyoto.jpg";

const ACCEPTED_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"]);

export function validateMemoryPhoto(file: Pick<File, "type" | "name" | "size">): string | null {
  if (file.size > MEMORY_PHOTO_MAX_BYTES) return MEMORY_PHOTO_SIZE_ERROR;
  const supported = file.type ? ACCEPTED_TYPES.has(file.type.toLowerCase()) : /\.(?:jpe?g|png|webp|heic|heif)$/i.test(file.name);
  return supported && file.size > 0 ? null : MEMORY_PHOTO_FORMAT_ERROR;
}

export type Rect = { x: number; y: number; width: number; height: number };

/** Centred crop of a width × height image to `aspect` (width / height). */
export function centerCrop(width: number, height: number, aspect = MEMORY_PHOTO_ASPECT): Rect {
  if (width / height > aspect) {
    const cropWidth = Math.round(height * aspect);
    return { x: Math.round((width - cropWidth) / 2), y: 0, width: cropWidth, height };
  }
  const cropHeight = Math.round(width / aspect);
  return { x: 0, y: Math.round((height - cropHeight) / 2), width, height: cropHeight };
}

/** Scale down (never up) so the long edge is at most `maxEdge`. */
export function fitLongEdge(width: number, height: number, maxEdge = MEMORY_PHOTO_MAX_EDGE) {
  const scale = Math.min(1, maxEdge / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

const DATA_URL = /^data:image\/(webp|jpeg|png);base64,([A-Za-z0-9+/=]+)$/;
const EXTENSIONS: Record<string, string> = { webp: "webp", jpeg: "jpg", png: "png" };

export function isImageDataUrl(value: string | undefined): value is string {
  return typeof value === "string" && value.startsWith("data:");
}

/** Bytes and type of a base64 image data URL, or null if it isn't one we store. */
export function parseImageDataUrl(value: string) {
  const match = DATA_URL.exec(value);
  if (!match) return null;
  const [, format, encoded] = match;
  return { mime: `image/${format}`, extension: EXTENSIONS[format], bytes: Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0)) };
}

export function memoryPhotoPath(userId: string, memoryId: string, bytes: Uint8Array, extension: string): string {
  return `${userId}/memories/${memoryId}-${bytesToHex(sha256(bytes)).slice(0, 12)}.${extension}`;
}

/** A value in `photo_url` that points into the bucket rather than at a URL or asset. */
export function isMemoryPhotoStoragePath(value: string | undefined): value is string {
  return typeof value === "string" && value.length > 0 && !/^(?:data:|https?:|\/)/i.test(value);
}

/** Browser-usable image URL for a stored `photoUrl` (public bucket, legacy data URL or static asset). */
export function memoryPhotoSrc(photoUrl: string | undefined): string | undefined {
  if (!photoUrl) return undefined;
  if (!isMemoryPhotoStoragePath(photoUrl)) return photoUrl;
  const configuration = getSupabaseConfiguration();
  if (!configuration) return undefined;
  const path = photoUrl.split("/").map(encodeURIComponent).join("/");
  return `${configuration.url}/storage/v1/object/public/${MEMORY_PHOTO_BUCKET}/${path}`;
}

export const isDemoProfileId = (id: string) => id.startsWith("demo-");

export function memoryDisplaySrc(memory: Pick<Memory, "photoUrl">, profileId: string): string | undefined {
  return memoryPhotoSrc(memory.photoUrl) ?? (isDemoProfileId(profileId) ? DEMO_MEMORY_PHOTO : undefined);
}

export type UploadedMemoryPhoto = { id: string; from: string; path: string | undefined };

/**
 * Swap uploaded data URLs for their storage paths. Shares `cache` across calls so a
 * memory object shared by the saved and the optimistic passport stays one object,
 * keeping the next save's change detection exact.
 */
export function applyUploadedMemoryPhotos(
  passport: TravellerPassportData,
  uploads: readonly UploadedMemoryPhoto[],
  cache = new Map<Memory, Memory>(),
): TravellerPassportData {
  if (!uploads.length) return passport;
  const byId = new Map(uploads.map((upload) => [upload.id, upload]));
  let changed = false;
  const memories = passport.memories.map((memory) => {
    const upload = byId.get(memory.id);
    if (!upload || memory.photoUrl !== upload.from) return memory;
    let replacement = cache.get(memory);
    if (!replacement) {
      replacement = { ...memory, photoUrl: upload.path };
      cache.set(memory, replacement);
    }
    changed = true;
    return replacement;
  });
  return changed ? { ...passport, memories } : passport;
}

export class MemoryPhotoError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MemoryPhotoError";
  }
}

export type ProcessedMemoryPhoto = { dataUrl: string; width: number; height: number };

async function decode(file: File): Promise<{ image: CanvasImageSource; width: number; height: number; close: () => void }> {
  // createImageBitmap applies EXIF orientation and decodes HEIC where the browser can (Safari).
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      return { image: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() };
    } catch { /* Fall back to <img> decoding below. */ }
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => (image.naturalWidth && image.naturalHeight ? resolve() : reject(new Error("empty")));
      image.onerror = () => reject(new Error("undecodable"));
      image.src = url;
    });
    return { image, width: image.naturalWidth, height: image.naturalHeight, close: () => undefined };
  } catch {
    throw new MemoryPhotoError(MEMORY_PHOTO_FORMAT_ERROR);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function encode(canvas: HTMLCanvasElement, type: string): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, MEMORY_PHOTO_QUALITY));
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => (typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("read")));
    reader.onerror = () => reject(new Error("read"));
    reader.readAsDataURL(blob);
  });
}

/**
 * Decode, optionally crop to the card frame, resize to ≤1600px and re-encode as
 * WebP (JPEG where WebP encoding isn't supported). Re-encoding drops all EXIF/GPS.
 */
export async function processMemoryPhoto(file: File, { crop }: { crop: boolean }): Promise<ProcessedMemoryPhoto> {
  const invalid = validateMemoryPhoto(file);
  if (invalid) throw new MemoryPhotoError(invalid);
  const source = await decode(file);
  try {
    const area = crop ? centerCrop(source.width, source.height) : { x: 0, y: 0, width: source.width, height: source.height };
    const size = fitLongEdge(area.width, area.height);
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const context = canvas.getContext("2d");
    if (!context) throw new MemoryPhotoError(MEMORY_PHOTO_FORMAT_ERROR);
    context.drawImage(source.image, area.x, area.y, area.width, area.height, 0, 0, size.width, size.height);
    let blob = await encode(canvas, "image/webp");
    if (!blob || blob.type !== "image/webp") blob = await encode(canvas, "image/jpeg");
    if (!blob) throw new MemoryPhotoError(MEMORY_PHOTO_FORMAT_ERROR);
    return { dataUrl: await blobToDataUrl(blob), ...size };
  } finally {
    source.close();
  }
}
