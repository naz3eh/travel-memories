"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { prefersStaticGlobe } from "@/lib/globe-preferences";
import { getCountryByCode } from "@/lib/countries";
import type { JourneyLeg, VisitedCountry } from "@/lib/types";

// The approved poster is a 680px orthographic globe centered on 44°E, 21°N.
// Match that projection without loading three.js or the airport catalog in LCP.
function posterPoint(lat: number, lng: number): { x: number; y: number } | null {
  const radians = Math.PI / 180;
  const phi = lat * radians, lambda = (lng - 44) * radians, tilt = 21 * radians;
  const visible = Math.sin(tilt) * Math.sin(phi) + Math.cos(tilt) * Math.cos(phi) * Math.cos(lambda);
  if (visible <= .04) return null;
  return {
    x: 340 + 277 * Math.cos(phi) * Math.sin(lambda),
    y: 327 - 277 * (Math.cos(tilt) * Math.sin(phi) - Math.sin(tilt) * Math.cos(phi) * Math.cos(lambda)),
  };
}

type AirportLookup = (code: string) => { lat: number; lng: number } | undefined;

function posterArc(leg: JourneyLeg, airport?: AirportLookup): string {
  const origin = getCountryByCode(leg.originCountryCode ?? "");
  const destination = getCountryByCode(leg.destinationCountryCode ?? "");
  const originAirport = airport?.(leg.originCode);
  const destinationAirport = airport?.(leg.divertedToCode || leg.destinationCode);
  const fromLat = leg.originLat ?? originAirport?.lat ?? origin?.lat;
  const fromLng = leg.originLng ?? originAirport?.lng ?? origin?.lng;
  const toLat = leg.destinationLat ?? destinationAirport?.lat ?? destination?.lat;
  const toLng = leg.destinationLng ?? destinationAirport?.lng ?? destination?.lng;
  if (fromLat == null || fromLng == null || toLat == null || toLng == null) return "";
  const longitudeDelta = ((toLng - fromLng + 540) % 360) - 180;
  let path = "", previousVisible = false;
  for (let i = 0; i <= 28; i++) {
    const t = i / 28;
    const point = posterPoint(fromLat + (toLat - fromLat) * t, fromLng + longitudeDelta * t);
    if (point) path += `${previousVisible ? "L" : "M"}${point.x.toFixed(1)},${point.y.toFixed(1)} `;
    previousVisible = Boolean(point);
  }
  return path;
}

function GlobePoster({ visitedCountries = [], legs = [] }: { visitedCountries?: VisitedCountry[]; legs?: JourneyLeg[] }) {
  const [airport, setAirport] = useState<AirportLookup>();
  useEffect(() => {
    if (!legs.some(leg => leg.mode === "flight" &&
      (leg.originLat == null || leg.destinationLat == null))) return;
    let active = true;
    // Keep the large airport catalog out of the first profile payload.
    void import("@/lib/airports").then(module => {
      if (active) setAirport(() => module.findAirport);
    });
    return () => { active = false; };
  }, [legs]);
  const points = [...new Set(visitedCountries.filter(country => country.status === "visited" && !country.isHidden)
    .map(country => country.countryCode.toUpperCase()))]
    .map(code => getCountryByCode(code)).filter(info => Boolean(info))
    .map(info => ({ code: info!.code, point: posterPoint(info!.lat, info!.lng) })).filter(item => item.point);
  const routes = [...legs].filter(leg => leg.mode === "flight" && !leg.isHidden)
    .sort((a, b) => b.departureDate.localeCompare(a.departureDate))
    .map(leg => posterArc(leg, airport)).filter(Boolean).slice(0, 10);
  return <section aria-label="Travel globe" className="travel-globe">
    <link rel="preload" as="image" href="/assets/v4/cache-v1/globe-base-day.webp" fetchPriority="high" />
    <link rel="preload" as="image" href="/assets/v4/cache-v1/globe-base-night.webp" fetchPriority="high" />
    <div className="relative h-[380px]">
      <img src="/assets/v4/cache-v1/globe-base-day.webp" width="680" height="680" fetchPriority="high"
        alt="Painted atlas globe with visited country pins and recent travel routes; countries listed below" className="theme-day h-full w-full object-contain" />
      <img src="/assets/v4/cache-v1/globe-base-night.webp" width="680" height="680" fetchPriority="high"
        alt="Moonlit atlas globe with visited country pins and recent travel routes; countries listed below" className="theme-night h-full w-full object-contain" />
      <svg viewBox="0 0 680 680" preserveAspectRatio="xMidYMid meet" aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full">
        {routes.map((path, index) => <path key={index} d={path} fill="none" stroke="var(--coral)"
          strokeWidth="1.6" strokeDasharray="2 4" opacity=".8" />)}
        {points.map(({ code, point }) => <g key={code}>
          <circle cx={point!.x} cy={point!.y} r="5.5" fill="var(--paper)" opacity=".75" />
          <circle cx={point!.x} cy={point!.y} r="3.5" fill="var(--coral)" />
        </g>)}
      </svg>
    </div>
  </section>;
}
const LiveGlobe = dynamic(() => import("./TravelGlobe").then(module => module.TravelGlobe), { ssr: false, loading: () => <GlobePoster /> });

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
    className="globe-focus-target relative min-h-[380px]">
    {live ? <LiveGlobe visitedCountries={visitedCountries} legs={legs} height={380} onInteractiveReady={focusInteractiveGlobe} /> : <GlobePoster visitedCountries={visitedCountries} legs={legs} />}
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
