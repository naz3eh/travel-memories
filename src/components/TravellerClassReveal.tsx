"use client";

import React, { useRef, useState } from "react";
import { preload } from "react-dom";
import { ChevronLeft, ChevronRight, Share2 } from "lucide-react";
import Link from "next/link";
import type { Profile, ScoreBreakdown } from "@/lib/types";
import { Button } from "@/components/ui/button";

interface TravellerClassRevealProps {
  profile: Profile;
  score: ScoreBreakdown;
  onShare?: () => void;
}

interface RevealSlide {
  kicker: string;
  title: string;
  metric: string;
  body: string;
  isFinal?: boolean;
}

export function TravellerClassReveal({
  profile,
  score,
  onShare,
}: TravellerClassRevealProps) {
  const [slide, setSlide] = useState(0);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  preload(score.travellerClass.mascotAsset, { as: "image", fetchPriority: "low" });

  const travelDetails = [
    ...(score.totalFlights > 0 ? [`${score.totalFlights} flights logged`] : []),
    ...(score.totalFlightKm > 0 ? [`${score.totalFlightKm.toLocaleString("en-US")} km flown`] : []),
    ...(score.uniqueBordersCount > 0 ? [`${score.uniqueBordersCount} land borders`] : []),
    ...(score.countedMemoriesCount > 0 ? [`${score.countedMemoriesCount} memories`] : []),
  ];
  const slideContent: (RevealSlide | null)[] = [
    {
      kicker: "PASSPORT OPENED",
      title: `${profile.displayName}'s Passport`,
      metric: `@${profile.username}`,
      body: "Every country, real immigration stamp, border crossing, and flight leg distilled into one Traveller Score.",
    },
    score.visitedCount > 0 ? {
      kicker: "COUNTRIES & RARITY",
      title: `${score.visitedCount} countries across ${score.continentsCount} continents`,
      metric: `${score.worldPercent}% of the world`,
      body: `Worth ${score.countriesPoints} country points plus ${score.continentsPoints} continent points — rarer destinations earn higher rarity credit.`,
    } : null,
    score.stampedCountriesCount > 0 ? {
      kicker: "REAL IMMIGRATION INK",
      title: `${score.stampedCountriesCount} countries with real ink`,
      metric: `+${score.inkPoints} ink pts`,
      body: "Real uploaded immigration stamps multiply each country's score by 1.5× (and 1.75× when ink-verified).",
    } : null,
    travelDetails.length > 0 ? {
      kicker: "MILES & BORDERS",
      title: score.totalFlightKm > 0 ? `${score.totalFlightKm.toLocaleString("en-US")} km flown` : "Travel beyond the runway",
      metric: travelDetails.join(" · "),
      body: "Flights, land borders, and saved memories add their own marks to your journey.",
    } : null,
    score.total > 0 ? {
      kicker: "CABIN TIER",
      title: `${score.tier} Class`,
      metric: `${score.total} pts`,
      body: score.nextTier
        ? `${score.pointsToNextTier} points away from ${score.nextTier}.`
        : "Top cabin unlocked.",
    } : null,
    {
      kicker: "TRAVELLER CLASS",
      title: score.travellerClass.name,
      metric: score.travellerClass.oneLiner,
      body: score.classReason,
      isFinal: true,
    },
  ];
  const slides = slideContent.filter((content): content is RevealSlide => content !== null);
  const activeIndex = Math.min(slide, slides.length - 1);

  const active = slides[activeIndex];
  const move = (step: number) => setSlide(Math.max(0, Math.min(slides.length - 1, activeIndex + step)));

  return (
    <div className="space-y-6">
      {/* Interactive Traveller Class reveal */}
      <section
        aria-label="Traveller Class reveal"
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
          event.preventDefault();
          move(event.key === "ArrowRight" ? 1 : -1);
        }}
        className="paper-cover relative overflow-hidden rounded-3xl border border-[var(--line)] bg-[var(--cover)] p-5 text-[var(--cover-foil)] shadow-xl sm:p-10"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono-code text-[11px] uppercase tracking-[0.14em] text-[var(--cover-foil)]">
            SLIDE {activeIndex + 1} OF {slides.length} · {active.kicker}
          </span>
          <span className="wordmark text-lg text-[var(--cover-foil)]">Travel Memories</span>
        </div>

        {/* Progress bars */}
        <div className="mt-2 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${slides.length}, minmax(0, 1fr))` }}>
          {slides.map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setSlide(idx)}
              aria-label={`Jump to slide ${idx + 1}`}
              aria-current={idx === activeIndex ? "step" : undefined}
              className="flex h-6 items-center rounded-full"
            >
              <span className={`h-1.5 w-full rounded-full transition ${idx <= activeIndex ? "bg-[var(--cover-foil)]" : "bg-[var(--cover-foil)]/20"}`} />
            </button>
          ))}
        </div>

        <div
          aria-live="polite"
          onTouchStart={(event) => {
            const touch = event.touches[0];
            touchStart.current = { x: touch.clientX, y: touch.clientY };
          }}
          onTouchEnd={(event) => {
            const start = touchStart.current;
            touchStart.current = null;
            if (!start) return;
            const x = event.changedTouches[0].clientX - start.x;
            const y = event.changedTouches[0].clientY - start.y;
            if (Math.abs(x) >= 50 && Math.abs(x) > Math.abs(y)) move(x < 0 ? 1 : -1);
          }}
          onTouchCancel={() => { touchStart.current = null; }}
          className="mt-4 grid min-h-40 touch-pan-y items-center gap-4 md:grid-cols-12"
        >
          <div className="space-y-3 md:col-span-8">
            <h2 className="font-display break-words text-3xl leading-tight sm:text-4xl">{active.title}</h2>
            <p className="font-mono-code break-words text-lg text-[var(--cover-foil)]">{active.metric}</p>
            <p className="max-w-xl text-sm leading-relaxed text-[var(--cover-foil)]">{active.body}</p>
            {active.isFinal && score.runnerUpClass ? (
              <p className="font-mono-code text-xs uppercase tracking-[0.1em] text-[var(--cover-foil)]">
                Runner-up class: {score.runnerUpClass.name}
              </p>
            ) : null}
          </div>

          {active.isFinal ? <div className="flex justify-center md:col-span-4">
            <div className="flex h-24 w-24 items-center justify-center rounded-3xl border border-[var(--cover-foil)]/35 bg-[var(--cover-foil)]/10 p-3 sm:h-36 sm:w-36">
              <img
                src={score.travellerClass.mascotAsset}
                alt={score.travellerClass.name}
                className="h-full w-full object-contain"
              />
            </div>
          </div> : null}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--cover-foil)]/25 pt-4">
          <div className="flex gap-2">
            <button
              type="button"
              disabled={activeIndex === 0}
              onClick={() => move(-1)}
              className="font-mono-code inline-flex min-h-11 items-center gap-1 rounded-full border border-[var(--cover-foil)]/40 px-3 py-2 text-xs uppercase disabled:opacity-35"
            >
              <ChevronLeft className="h-4 w-4" /> Prev
            </button>
            <button
              type="button"
              disabled={activeIndex === slides.length - 1}
              onClick={() => move(1)}
              className="font-mono-code inline-flex min-h-11 items-center gap-1 rounded-full bg-[var(--cover-foil)] px-3 py-2 text-xs uppercase text-[var(--cover)] disabled:cursor-not-allowed disabled:opacity-35"
            >
              Next <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {!active.isFinal ? (
            <Button type="button" onClick={() => setSlide(slides.length - 1)} variant="link" size="touch" className="px-2 text-xs">
              Skip to class
            </Button>
          ) : onShare ? (
            <button
              type="button"
              onClick={onShare}
              className="font-mono-code inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[var(--cover-foil)] px-3 py-2 text-xs uppercase tracking-[0.06em] text-[var(--cover)]"
            >
              <Share2 className="h-3.5 w-3.5" /> Share your card
            </button>
          ) : null}
        </div>
      </section>

      <p className="text-center text-xs text-[var(--ink-soft)]">
        <Link prefetch={false} href="/how-it-works" className="underline underline-offset-4 hover:text-[var(--ink)]">
          How is my score calculated?
        </Link>
      </p>
    </div>
  );
}
