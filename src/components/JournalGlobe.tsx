"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import type { JourneyLeg, VisitedCountry } from "@/lib/types";

function GlobePoster() {
  return <div className="journal-globe-poster">
    <img className="theme-day" src="/assets/v4/globe-day.svg" width="680" height="680" alt="Painted globe joining Lisbon, Marrakesh, Istanbul and Mumbai" fetchPriority="high" />
    <img className="theme-night" src="/assets/v4/globe-night.svg" width="680" height="680" alt="Moonlit painted globe joining Lisbon, Marrakesh, Istanbul and Mumbai" fetchPriority="high" />
  </div>;
}
const Globe = dynamic(() => import("./TravelGlobe").then(module => module.TravelGlobe), { ssr: false, loading: GlobePoster });
const routes: JourneyLeg[] = [["LIS", "RAK"], ["RAK", "IST"], ["IST", "BOM"]].map(([originCode, destinationCode], i) => ({
  id: `atlas-${i}`, mode: "flight", originCode, destinationCode, departureDate: "2025-01-01", distanceKm:0, source:"manual",
} as JourneyLeg));
const places: VisitedCountry[] = ["PT", "MA", "TR", "IN"].map(countryCode => ({ countryCode, status: "visited" } as VisitedCountry));

export function JournalGlobe() {
  const [live, setLive] = useState(false);
  useEffect(() => {
    // Leave the lightweight painted fallback on the initial critical path.
    // The canvas is an enhancement: never needed to read or navigate the page.
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const timer = window.setTimeout(() => { if (!motion.matches) setLive(true); }, 2400);
    return () => window.clearTimeout(timer);
  }, []);
  return <div className="journal-globe">
    {live ? <div className="journal-globe-live"><Globe visitedCountries={places} legs={routes} height={600} variant="hero" /></div> : <GlobePoster />}
  </div>;
}
