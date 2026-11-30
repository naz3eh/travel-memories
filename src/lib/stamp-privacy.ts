/**
 * Real-stamp privacy & redaction pipeline.
 *
 * Security boundary:
 * - Redactions MUST be baked into the output pixel buffer (never CSS blur).
 * - EXIF / GPS / camera metadata MUST be stripped before upload (Canvas re-encode
 *   drops all metadata; stripExifFromJpegBytes also provides binary-level stripping).
 * - Originals are never uploaded or stored publicly.
 */

export interface RedactionRegion {
  id: string;
  /** Normalized 0..1 coordinates relative to cropped image */
  x: number;
  y: number;
  width: number;
  height: number;
  reason?: string;
  autoDetected?: boolean;
}

export type RedactionMode = "mosaic" | "solid";

export interface StampProcessOptions {
  rotationDeg: number; // 0, 90, 180, 270 or fine angle
  crop?: { x: number; y: number; width: number; height: number }; // normalized 0..1
  removeBackground?: boolean;
  backgroundThreshold?: number; // 0..255, default 215
  redactions: RedactionRegion[];
  redactionMode?: RedactionMode;
}

/**
 * Pure pixel-level redaction baked directly into RGBA image data.
 * Works identically in Node tests and browser Canvas ImageData.
 */
export function applyPixelRedaction(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  regions: RedactionRegion[],
  mode: RedactionMode = "mosaic",
  blockSize = 14,
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(rgba);
  if (width <= 0 || height <= 0 || regions.length === 0) return out;

  const step = Math.max(4, Math.round(blockSize));

  for (const region of regions) {
    const x0 = Math.max(0, Math.floor(region.x * width));
    const y0 = Math.max(0, Math.floor(region.y * height));
    const x1 = Math.min(width, Math.ceil((region.x + region.width) * width));
    const y1 = Math.min(height, Math.ceil((region.y + region.height) * height));

    if (x1 <= x0 || y1 <= y0) continue;

    if (mode === "solid") {
      // Warm cream-paper redaction bar (#EFE5D6) so it looks intentional on a passport page
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const idx = (y * width + x) * 4;
          out[idx] = 239;
          out[idx + 1] = 229;
          out[idx + 2] = 214;
          out[idx + 3] = 255;
        }
      }
      continue;
    }

    // Heavy mosaic pixelation — irreversible average per block
    for (let by = y0; by < y1; by += step) {
      for (let bx = x0; bx < x1; bx += step) {
        const bxEnd = Math.min(x1, bx + step);
        const byEnd = Math.min(y1, by + step);
        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        let aSum = 0;
        let count = 0;

        for (let y = by; y < byEnd; y++) {
          for (let x = bx; x < bxEnd; x++) {
            const idx = (y * width + x) * 4;
            rSum += out[idx];
            gSum += out[idx + 1];
            bSum += out[idx + 2];
            aSum += out[idx + 3];
            count += 1;
          }
        }

        if (count === 0) continue;
        const rAvg = Math.round(rSum / count);
        const gAvg = Math.round(gSum / count);
        const bAvg = Math.round(bSum / count);
        const aAvg = Math.round(aSum / count);

        for (let y = by; y < byEnd; y++) {
          for (let x = bx; x < bxEnd; x++) {
            const idx = (y * width + x) * 4;
            out[idx] = rAvg;
            out[idx + 1] = gAvg;
            out[idx + 2] = bAvg;
            out[idx + 3] = aAvg;
          }
        }
      }
    }
  }

  return out;
}

/**
 * Optional paper background cleanup: lifts near-white/pale-cream paper pixels to clean
 * transparency so stamp ink blends naturally onto the digital passport page.
 */
export function applyBackgroundCleanup(
  rgba: Uint8ClampedArray,
  threshold = 212,
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(rgba);
  for (let i = 0; i < out.length; i += 4) {
    const r = out[i];
    const g = out[i + 1];
    const b = out[i + 2];
    const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
    const chroma = Math.max(r, g, b) - Math.min(r, g, b);

    // Light neutral paper -> transparent; keep colored ink
    if (luminance >= threshold && chroma < 32) {
      out[i + 3] = 0;
    } else if (luminance >= threshold - 25 && chroma < 24) {
      const fade = (threshold - luminance) / 25;
      out[i + 3] = Math.round(out[i + 3] * Math.max(0, Math.min(1, fade)));
    }
  }
  return out;
}

/**
 * Heuristic MRZ & passport-number strip detector on raw RGBA pixels.
 * Scans the bottom 26% of an image for wide, horizontally-dense dark text bands
 * characteristic of ICAO 9303 2-line Machine Readable Zones.
 */
export function detectMrzZonesFromPixels(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
): RedactionRegion[] {
  if (width < 20 || height < 20) return [];

  const startY = Math.floor(height * 0.72);
  const darkRowFlags: boolean[] = [];

  for (let y = startY; y < height; y++) {
    let darkTransitions = 0;
    let prevDark = false;
    let darkPixels = 0;

    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const lum = 0.299 * rgba[idx] + 0.587 * rgba[idx + 1] + 0.114 * rgba[idx + 2];
      const isDark = lum < 115;
      if (isDark) darkPixels += 1;
      if (isDark !== prevDark) darkTransitions += 1;
      prevDark = isDark;
    }

    const density = darkPixels / width;
    // MRZ lines have many dark/light character transitions across >55% of width
    const looksLikeTextBand = darkTransitions >= Math.max(18, width * 0.08) && density >= 0.08 && density <= 0.65;
    darkRowFlags.push(looksLikeTextBand);
  }

  const textRowsCount = darkRowFlags.filter(Boolean).length;
  if (textRowsCount < Math.max(4, Math.floor(height * 0.03))) {
    return [];
  }

  const firstIdx = darkRowFlags.findIndex(Boolean);
  let lastIdx = darkRowFlags.length - 1;
  while (lastIdx >= 0 && !darkRowFlags[lastIdx]) lastIdx -= 1;

  const padY = Math.max(4, Math.round(height * 0.02));
  const y0 = Math.max(0, startY + firstIdx - padY);
  const y1 = Math.min(height, startY + lastIdx + padY);

  return [
    {
      id: "auto-mrz-band",
      x: 0.02,
      y: y0 / height,
      width: 0.96,
      height: Math.min(1 - y0 / height, (y1 - y0) / height),
      reason: "Possible MRZ / machine-readable zone detected at bottom",
      autoDetected: true,
    },
  ];
}

/**
 * Detect sensitive passport text patterns (MRZ chevrons, passport numbers, etc.)
 * in any OCR or user-supplied note/caption text.
 */
export function detectSensitiveTextPatterns(text: string): string[] {
  const warnings: string[] = [];
  if (!text) return warnings;

  if (/P<[A-Z]{3}[A-Z<]{5,}|<{3,}/.test(text)) {
    warnings.push("Machine-readable zone (MRZ) chevrons detected");
  }
  if (/\b[A-Z]{1,2}\d{6,8}\b/.test(text)) {
    warnings.push("Possible passport number pattern detected");
  }
  return warnings;
}

/**
 * Strip EXIF (APP1), IPTC (APP13), XMP, and JPEG comment (COM) metadata segments
 * from raw JPEG bytes while keeping image scan data intact.
 */
export function stripExifFromJpegBytes(bytes: Uint8Array): Uint8Array {
  // Check JPEG SOI marker 0xFF 0xD8
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    return bytes;
  }

  const chunks: Uint8Array[] = [bytes.slice(0, 2)];
  let offset = 2;

  while (offset + 1 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      chunks.push(bytes.slice(offset));
      break;
    }

    const marker = bytes[offset + 1];

    // Start of Scan (0xDA) or End of Image (0xD9): copy remainder verbatim
    if (marker === 0xda || marker === 0xd9) {
      chunks.push(bytes.slice(offset));
      break;
    }

    // Standalone markers without length
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      chunks.push(bytes.slice(offset, offset + 2));
      offset += 2;
      continue;
    }

    if (offset + 3 >= bytes.length) break;
    const segLen = (bytes[offset + 2] << 8) | bytes[offset + 3];
    const nextOffset = offset + 2 + segLen;

    // Strip APP1 (0xE1 EXIF/XMP/GPS), APP2 (0xE2 ICC optional — keep? strip APP13/COM), APP13 (0xED), COM (0xFE)
    const shouldStrip = marker === 0xe1 || marker === 0xed || marker === 0xfe;
    if (!shouldStrip) {
      chunks.push(bytes.slice(offset, Math.min(nextOffset, bytes.length)));
    }

    offset = nextOffset;
  }

  const totalLen = chunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Uint8Array(totalLen);
  let pos = 0;
  for (const chunk of chunks) {
    out.set(chunk, pos);
    pos += chunk.length;
  }
  return out;
}

/**
 * Browser-side full stamp processor:
 * Draws cropped + rotated image onto an offscreen Canvas (which inherently strips 100% of
 * EXIF/GPS metadata), applies optional background cleanup, bakes pixel redactions, and
 * returns a clean WebP/PNG data URL.
 */
export async function processStampImageInBrowser(
  imgElement: HTMLImageElement,
  options: StampProcessOptions,
): Promise<{ dataUrl: string; width: number; height: number }> {
  const natW = imgElement.naturalWidth;
  const natH = imgElement.naturalHeight;

  const crop = options.crop ?? { x: 0, y: 0, width: 1, height: 1 };
  const sx = Math.round(crop.x * natW);
  const sy = Math.round(crop.y * natH);
  const sw = Math.max(1, Math.round(crop.width * natW));
  const sh = Math.max(1, Math.round(crop.height * natH));

  // Cap output max dimension to 1200px for crisp stamp detail with small payload
  const maxDim = 1200;
  const scale = Math.min(1, maxDim / Math.max(sw, sh));
  const dw = Math.max(1, Math.round(sw * scale));
  const dh = Math.max(1, Math.round(sh * scale));

  const rad = ((options.rotationDeg % 360) * Math.PI) / 180;
  const absCos = Math.abs(Math.cos(rad));
  const absSin = Math.abs(Math.sin(rad));
  const outW = Math.max(1, Math.round(dw * absCos + dh * absSin));
  const outH = Math.max(1, Math.round(dw * absSin + dh * absCos));

  const canvas = document.createElement("canvas");
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable");

  ctx.save();
  ctx.translate(outW / 2, outH / 2);
  ctx.rotate(rad);
  ctx.drawImage(imgElement, sx, sy, sw, sh, -dw / 2, -dh / 2, dw, dh);
  ctx.restore();

  const imgData = ctx.getImageData(0, 0, outW, outH);
  let pixels: Uint8ClampedArray = imgData.data;

  if (options.removeBackground) {
    pixels = applyBackgroundCleanup(pixels, options.backgroundThreshold ?? 212);
  }

  if (options.redactions.length > 0) {
    pixels = applyPixelRedaction(
      pixels,
      outW,
      outH,
      options.redactions,
      options.redactionMode ?? "mosaic",
      Math.max(10, Math.round(Math.min(outW, outH) / 36)),
    );
  }

  const finalImageData = new ImageData(new Uint8ClampedArray(pixels), outW, outH);
  ctx.putImageData(finalImageData, 0, 0);

  const mime = options.removeBackground ? "image/png" : "image/webp";
  return {
    dataUrl: canvas.toDataURL(mime, 0.9),
    width: outW,
    height: outH,
  };
}
