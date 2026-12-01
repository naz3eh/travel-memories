"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { prefersStaticGlobe } from "@/lib/globe-preferences";
import { getCountryByCode } from "@/lib/countries";
import type { JourneyLeg, VisitedCountry } from "@/lib/types";

function GlobePoster() {
  return <section aria-label="Travel globe" className="travel-globe">
    <link rel="preload" as="image" href="/assets/v4/globe-base-day.webp" fetchPriority="high" />
    <link rel="preload" as="image" href="/assets/v4/globe-base-night.webp" fetchPriority="high" />
    <div className="h-[380px]">
      <img src="/assets/v4/globe-base-day.webp" width="680" height="680" fetchPriority="high"
        alt="Painted atlas globe; your countries are listed below" className="theme-day h-full w-full object-contain" />
      <img src="/assets/v4/globe-base-night.webp" width="680" height="680" fetchPriority="high"
        alt="Moonlit atlas globe; your countries are listed below" className="theme-night h-full w-full object-contain" />
    </div>
  </section>;
}
const LiveGlobe = dynamic(() => import("./TravelGlobe").then(module => module.TravelGlobe), { ssr: false, loading: GlobePoster });

/** Keep the painted first view stable; load three.js only for a live globe. */
export function ProfileGlobe({ visitedCountries, legs }: { visitedCountries: VisitedCountry[]; legs: JourneyLeg[] }) {
  const visitedCodes = [...new Set(visitedCountries.filter(country => country.status === "visited").map(country => country.countryCode.toUpperCase()))];
  const [live, setLive] = useState(false);
  const [canExplore, setCanExplore] = useState(false);
  const frameRef = useRef<HTMLDivElement>(null);
  const focusInteractiveGlobe = useCallback((control: HTMLDivElement) => {
    // Do not steal focus if the visitor moved on while the chunk was loading.
    if (document.activeElement === frameRef.current) control.focus();
  }, []);
  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const device = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
    const update = () => {
      const allowed = !prefersStaticGlobe({ reducedMotion: motion.matches, saveData: device.connection?.saveData,
        deviceMemory: device.deviceMemory, hardwareConcurrency: device.hardwareConcurrency });
      setCanExplore(allowed);
      if (!allowed) setLive(false);
    };
    update();
    motion.addEventListener("change", update);
    return () => motion.removeEventListener("change", update);
  }, []);

  return <div><div ref={frameRef} role="group" aria-label="Globe viewer" tabIndex={-1}
    className="relative min-h-[380px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)]">
    {live ? <LiveGlobe visitedCountries={visitedCountries} legs={legs} height={380} onInteractiveReady={focusInteractiveGlobe} /> : <GlobePoster />}
    {!live && canExplore ? <button type="button" onClick={() => { frameRef.current?.focus(); setLive(true); }}
      className="absolute bottom-3 left-1/2 min-h-11 -translate-x-1/2 whitespace-nowrap rounded-full border border-[var(--rule)] bg-[var(--paper)] px-4 text-sm text-[var(--ink)]">
      Explore globe ↗
    </button> : null}
  </div>
    {!live ? <details className="mt-2 text-sm text-[var(--ink)]">
      <summary className="w-fit cursor-pointer rounded px-2 py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--coral)]">
        {visitedCodes.length} visited countries
      </summary>
      {visitedCodes.length ? <ul className="ml-7 list-disc py-2">
        {visitedCodes.map(code => <li key={code}>{getCountryByCode(code)?.name ?? code}</li>)}
      </ul> : <p className="px-2 py-1">No countries marked visited yet.</p>}
    </details> : null}
  </div>;
}
