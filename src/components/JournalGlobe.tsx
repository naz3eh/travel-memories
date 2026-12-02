"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import type { JourneyLeg, VisitedCountry } from "@/lib/types";
import { prefersStaticGlobe } from "@/lib/globe-preferences";

function GlobePoster() {
  return <div className="journal-globe-poster">
    <img className="theme-day" src="/assets/v4/cache-v1/globe-day.webp" width="680" height="680" alt="Painted globe joining Lisbon, Marrakesh, Istanbul and Mumbai" fetchPriority="high" />
    <img className="theme-night" src="/assets/v4/cache-v1/globe-night.webp" width="680" height="680" alt="Moonlit painted globe joining Lisbon, Marrakesh, Istanbul and Mumbai" fetchPriority="high" />
  </div>;
}
const Globe = dynamic(() => import("./TravelGlobe").then(module => module.TravelGlobe), { ssr: false, loading: GlobePoster });
const routes: JourneyLeg[] = [["LIS", "RAK"], ["RAK", "IST"], ["IST", "BOM"]].map(([originCode, destinationCode], i) => ({
  id: `atlas-${i}`, mode: "flight", originCode, destinationCode, departureDate: "2025-01-01", distanceKm:0, source:"manual",
} as JourneyLeg));
const places: VisitedCountry[] = ["PT", "MA", "TR", "IN"].map(countryCode => ({ countryCode, status: "visited" } as VisitedCountry));

export function JournalGlobe() {
  const [live, setLive] = useState(false);
  const [canExplore, setCanExplore] = useState(false);
  useEffect(() => {
    // Keep the first painted image stable on small screens. 3D is available on
    // request rather than replacing the mobile LCP with a late-loaded image.
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const device = navigator as Navigator & {deviceMemory?: number; connection?: {saveData?: boolean}};
    const canAnimate = !prefersStaticGlobe({ reducedMotion:motion.matches, saveData:device.connection?.saveData, deviceMemory:device.deviceMemory, hardwareConcurrency:device.hardwareConcurrency });
    setCanExplore(canAnimate);
    const timer = window.setTimeout(() => { if (canAnimate && window.innerWidth >= 800) setLive(true); }, 2400);
    return () => window.clearTimeout(timer);
  }, []);
  return <div className="journal-globe">
    {live ? <div className="journal-globe-live"><Globe visitedCountries={places} legs={routes} height={600} variant="hero" /></div> : <GlobePoster />}
    {!live && canExplore ? <button type="button" className="journal-globe-control" onClick={() => setLive(true)}>Explore globe ↗</button> : null}
  </div>;
}
