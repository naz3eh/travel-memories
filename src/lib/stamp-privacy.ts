/**
 * Real-stamp privacy & redaction pipeline.
 *
 * Security boundary:
 * - Redactions MUST be baked into the output pixel buffer (never CSS blur).
 * - EXIF / GPS / camera metadata MUST be stripped before upload (Canvas re-encode
 *   drops all metadata; stripExifFromJpegBytes also provides binary-level stripping).
 * - Originals are never uploaded or stored publicly.
 */

export interface StampRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface RedactionRegion extends StampRect {
  id: string;
  reason?: string;
  autoDetected?: boolean;
}

export type RedactionMode = "mosaic" | "solid";

export interface StampProcessOptions {
  rotationDeg: number; // 0, 90, 180, 270 or fine angle
  /** Crop and redactions are normalized to the full rotated image. */
  crop?: StampRect;
  removeBackground?: boolean;
  backgroundThreshold?: number; // 0..255, default 215
  redactions: RedactionRegion[];
  redactionMode?: RedactionMode;
}

const fullStamp: StampRect = { x: 0, y: 0, width: 1, height: 1 };

export function rotateStampRect<T extends StampRect>(rect: T, degrees: -90 | 90): T {
  const { x, y, width, height } = rect;
  return {
    ...rect,
    x: degrees === 90 ? 1 - (y + height) : y,
    y: degrees === 90 ? x : 1 - (x + width),
    width: height,
    height: width,
  };
}

export function getCroppedRedactions(regions: RedactionRegion[], crop: StampRect): RedactionRegion[] {
  if (crop.width <= 0 || crop.height <= 0) return [];

  return regions.flatMap((region) => {
    const left = Math.max(crop.x, region.x);
    const top = Math.max(crop.y, region.y);
    const right = Math.min(crop.x + crop.width, region.x + region.width);
    const bottom = Math.min(crop.y + crop.height, region.y + region.height);
    if (right <= left || bottom <= top) return [];
    return [{
      ...region,
      x: (left - crop.x) / crop.width,
      y: (top - crop.y) / crop.height,
      width: (right - left) / crop.width,
      height: (bottom - top) / crop.height,
    }];
  });
}

export function mergeDetectedRedactions(
  regions: RedactionRegion[],
  detected: RedactionRegion[],
): RedactionRegion[] {
  const coordinates = ["x", "y", "width", "height"] as const;
  let merged = regions;
  for (const region of detected) {
    if (merged.some((existing) =>
      coordinates.every((key) => Math.abs(existing[key] - region[key]) < 1e-6),
    )) continue;

    let id = region.id;
    for (let suffix = 1; merged.some((existing) => existing.id === id); suffix++) {
      id = `${region.id}-${suffix}`;
    }
    merged = [...merged, { ...region, id }];
  }
  return merged;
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

const MRZ_WORKING_WIDTH = 600;

function getMrzWorkingSize(width: number, height: number) {
  const scale = Math.min(1, MRZ_WORKING_WIDTH / width);
  return { width: Math.round(width * scale), height: Math.max(1, Math.round(height * scale)) };
}

/** Suggest horizontal two- or three-line MRZ bands; this does not read text. */
export function detectMrzZonesFromPixels(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
): RedactionRegion[] {
  if (width < 20 || height < 20 || rgba.length !== width * height * 4) return [];
  const working = getMrzWorkingSize(width, height);
  const xEdges = Array.from({ length: working.width + 1 }, (_, x) => Math.floor(x * width / working.width));
  const lines: { start: number; end: number; shapeChanges: number }[] = [];
  let previousRow: Uint8Array<ArrayBuffer> | undefined;
  let row = new Uint8Array(working.width);

  for (let y = 0; y < working.height; y++) {
    const top = Math.floor(y * height / working.height);
    const bottom = Math.floor((y + 1) * height / working.height);
    let transitions = 0;
    let previousDark = false;
    let darkPixels = 0;
    let left = working.width;
    let right = 0;
    let changedPixels = 0;

    for (let x = 0; x < working.width; x++) {
      let luminance = 0;
      for (let sy = top; sy < bottom; sy++) {
        for (let sx = xEdges[x]; sx < xEdges[x + 1]; sx++) {
          const i = (sy * width + sx) * 4;
          const ink = 0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2];
          luminance += 255 - (255 - ink) * rgba[i + 3] / 255;
        }
      }
      const dark = luminance < 135 * (bottom - top) * (xEdges[x + 1] - xEdges[x]);
      row[x] = Number(dark);
      if (previousRow && row[x] !== previousRow[x]) changedPixels++;
      if (dark) {
        darkPixels++;
        left = Math.min(left, x);
        right = x;
      }
      if (dark !== previousDark) transitions++;
      previousDark = dark;
    }

    const density = darkPixels / working.width;
    if (transitions < Math.max(18, working.width * 0.045) ||
        density < 0.08 || density > 0.65 || right - left + 1 < working.width * 0.33) continue;

    const previous = lines[lines.length - 1];
    if (previous && y - previous.end <= Math.floor(working.width * 0.003)) {
      if (y === previous.end && changedPixels >= working.width * 0.04) previous.shapeChanges++;
      previous.end = y + 1;
    } else lines.push({ start: y, end: y + 1, shapeChanges: 0 });
    const spare = previousRow;
    previousRow = row;
    row = spare ?? new Uint8Array(working.width);
  }

  const getBand = (group: typeof lines) => {
    if (group.length !== 2 && group.length !== 3) return;

    const heights = group.map((line) => line.end - line.start);
    const shortest = Math.min(...heights);
    const tallest = Math.max(...heights);
    const start = group[0].start;
    const end = group[group.length - 1].end;
    const bandRatio = (end - start) / working.width;
    if (shortest < Math.max(2, Math.round(working.width * 0.012)) || tallest > shortest * 2 ||
        bandRatio < 0.04 || bandRatio > 0.24 ||
        group.some((line, index) => line.shapeChanges < 2 ||
          (index > 0 && line.start - group[index - 1].end > tallest * 1.5))) return;

    const padding = Math.ceil(tallest / 2);
    const firstPitch = group[1].start - start;
    const lastPitch = group.length === 3 ? group[2].start - group[1].start : firstPitch;
    const heightVariation = (tallest - shortest) / tallest;
    const pitchVariation = Math.abs(firstPitch - lastPitch) / Math.max(firstPitch, lastPitch);
    const score = heightVariation + pitchVariation + (group.length === 2 ? 0.1 : 0);
    return {
      start: Math.max(0, start - padding),
      end: Math.min(working.height, end + padding),
      score,
    };
  };

  const bands: { start: number; end: number }[] = [];
  for (let i = 0; i < lines.length;) {
    let j = i + 1;
    while (j < lines.length && lines[j].start - lines[j - 1].end <= working.width * 0.06) j++;
    const group = lines.slice(i, j);
    i = j;
    const wholeBand = getBand(group);
    if (wholeBand) {
      bands.push(wholeBand);
      continue;
    }

    const candidates: (NonNullable<ReturnType<typeof getBand>> & { firstLine: number; lastLine: number })[] = [];
    for (let firstLine = 0; firstLine + 1 < group.length; firstLine++) {
      for (const size of [2, 3]) {
        const lastLine = firstLine + size - 1;
        if (lastLine >= group.length) continue;
        const band = getBand(group.slice(firstLine, lastLine + 1));
        if (band) candidates.push({ ...band, firstLine, lastLine });
      }
    }

    const bestScores = group.map(() => Infinity);
    const ambiguityMargin = 0.05;
    const selected = candidates.sort((a, b) => a.score - b.score).filter((candidate) => {
      const { firstLine, lastLine, score } = candidate;
      const bestOverlap = Math.min(...bestScores.slice(firstLine, lastLine + 1));
      if (score > bestOverlap + ambiguityMargin) return false;
      for (let line = firstLine; line <= lastLine; line++) bestScores[line] = Math.min(bestScores[line], score);
      return true;
    });

    let merged: (typeof selected)[number] | undefined;
    for (const candidate of selected.sort((a, b) => a.firstLine - b.firstLine)) {
      if (merged && candidate.firstLine <= merged.lastLine) {
        merged.start = Math.min(merged.start, candidate.start);
        merged.end = Math.max(merged.end, candidate.end);
        merged.lastLine = Math.max(merged.lastLine, candidate.lastLine);
      } else {
        merged = candidate;
        bands.push(merged);
      }
    }
  }
  return bands.map(({ start, end }, index) => ({
    id: index ? `auto-mrz-band-${index}` : "auto-mrz-band",
    x: 0,
    y: start / working.height,
    width: 1,
    height: (end - start) / working.height,
    reason: "Possible machine-readable zone",
    autoDetected: true,
  }));
}

export function suggestMrzZonesInBrowser(image: HTMLImageElement, rotationDeg: number): RedactionRegion[] {
  const sideways = rotationDeg % 180 !== 0;
  const width = sideways ? image.naturalHeight : image.naturalWidth;
  const height = sideways ? image.naturalWidth : image.naturalHeight;
  const maxDim = Math.max(width, height) * Math.min(1, MRZ_WORKING_WIDTH / width);
  const canvas = drawStampCanvas(image, rotationDeg, undefined, maxDim);
  const pixels = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height);
  return detectMrzZonesFromPixels(pixels.data, pixels.width, pixels.height);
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

export function drawStampCanvas(
  imgElement: HTMLImageElement,
  rotationDeg: number,
  crop: StampRect = fullStamp,
  maxDim = 1200,
): HTMLCanvasElement {
  const natW = imgElement.naturalWidth;
  const natH = imgElement.naturalHeight;
  if (!natW || !natH) throw new Error("Stamp photo could not be decoded");
  if (crop.width <= 0 || crop.height <= 0) throw new Error("Stamp crop is empty");

  const rad = ((rotationDeg % 360) * Math.PI) / 180;
  const absCos = Math.abs(Math.cos(rad));
  const absSin = Math.abs(Math.sin(rad));
  const fullWidth = natW * absCos + natH * absSin;
  const fullHeight = natW * absSin + natH * absCos;
  const cropWidth = crop.width * fullWidth;
  const cropHeight = crop.height * fullHeight;
  const scale = Math.min(1, maxDim / Math.max(cropWidth, cropHeight));

  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(cropWidth * scale));
  canvas.height = Math.max(1, Math.round(cropHeight * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable");

  ctx.scale(canvas.width / cropWidth, canvas.height / cropHeight);
  ctx.translate(fullWidth * (0.5 - crop.x), fullHeight * (0.5 - crop.y));
  ctx.rotate(rad);
  ctx.drawImage(imgElement, -natW / 2, -natH / 2, natW, natH);
  return canvas;
}

/**
 * Re-encodes the stamp from canvas pixels, without original metadata.
 */
export async function processStampImageInBrowser(
  imgElement: HTMLImageElement,
  options: StampProcessOptions,
): Promise<{ dataUrl: string; width: number; height: number }> {
  const canvas = drawStampCanvas(imgElement, options.rotationDeg, options.crop);
  const { width: outW, height: outH } = canvas;
  const ctx = canvas.getContext("2d")!;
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
      options.crop ? getCroppedRedactions(options.redactions, options.crop) : options.redactions,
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
