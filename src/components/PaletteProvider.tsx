"use client";

import { useSyncExternalStore } from "react";
import { getPreviewPalette, PALETTE_KEY, resolvePalette } from "@/lib/palettes";

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-palette"] });
  const restoreFromUrl = () => {
    const value = new URLSearchParams(location.search).get("palette");
    if (value === null) return;
    const palette = resolvePalette(value);
    document.documentElement.dataset.palette = palette;
    try { sessionStorage.setItem(PALETTE_KEY, palette); } catch { /* Storage may be blocked. */ }
  };
  window.addEventListener("popstate", restoreFromUrl);
  return () => {
    observer.disconnect();
    window.removeEventListener("popstate", restoreFromUrl);
  };
}

// No context wrapper or server query reads: pages retain static generation.
export function usePalette() {
  return useSyncExternalStore(subscribe, getPreviewPalette, () => "a" as const);
}
