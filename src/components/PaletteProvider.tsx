"use client";

import type { PaletteId } from "@/lib/palettes";

// Single released palette; kept as a hook so call sites stay unchanged.
export function usePalette(): PaletteId {
  return "c";
}
