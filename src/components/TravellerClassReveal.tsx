"use client";

import React, { useRef, useState } from "react";
import { preload } from "react-dom";
import { ChevronLeft, ChevronRight, Share2, Sparkles } from "lucide-react";
import type { Profile, ScoreBreakdown } from "@/lib/types";

interface TravellerClassRevealProps {
  profile: Profile;
  score: ScoreBreakdown;
  onShare?: () => void;
  showBreakdown?: boolean;
}

export function TravellerClassReveal({
  profile,
  score,
  onShare,
  showBreakdown = true,
}: TravellerClassRevealProps) {
  const [slide, setSlide] = useState(0);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  preload(score.travellerClass.mascotAsset, { as: "image", fetchPriority: "low" });

  const slides = [
    {
      kicker: "SLIDE 1 OF 6 · PASSPORT OPENED",
      title: `${profile.displayName}'s Passport`,
      metric: `@${profile.username}`,
      body: "Every country, real immigration stamp, border crossing, and flight leg distilled into one Traveller Score.",
    },
    {
      kicker: "SLIDE 2 OF 6 · COUNTRIES & RARITY",
      title: `${score.visitedCount} countries across ${score.continentsCount} continents`,
      metric: `${score.worldPercent}% of the world`,
      body: `Worth ${score.countriesPoints} country points plus ${score.continentsPoints} continent points — rarer destinations earn higher rarity credit.`,
    },
    {
      kicker: "SLIDE 3 OF 6 · REAL IMMIGRATION INK",
      title: `${score.stampedCountriesCount} countries with real ink`,
      metric: `+${score.inkPoints} ink pts`,
      body: "Real uploaded immigration stamps multiply each country's score by 1.5× (and 1.75× when ink-verified).",
    },
    {
      kicker: "SLIDE 4 OF 6 · MILES & BORDERS",
      title: `${score.totalFlightKm.toLocaleString("en-US")} km flown`,
      metric: `${(score.totalFlightKm / 40075).toFixed(1)}× around Earth`,
      body: `${score.totalFlights} flights logged (+${score.flightsPoints} pts), ${score.uniqueBordersCount} land borders (+${score.bordersPoints} pts), and ${score.countedMemoriesCount} memories (+${score.memoriesPoints} pts).`,
    },
    {
      kicker: "SLIDE 5 OF 6 · CABIN TIER",
      title: `${score.tier} Class`,
      metric: `${score.total} pts`,
      body: score.nextTier
        ? `${score.pointsToNextTier} points away from ${score.nextTier}.`
        : "Top cabin unlocked.",
    },
    {
      kicker: "SLIDE 6 OF 6 · TRAVELLER CLASS",
      title: score.travellerClass.name,
      metric: score.travellerClass.oneLiner,
      body: score.classReason,
      isFinal: true,
    },
  ];

  const active = slides[slide];
  const move = (step: number) => setSlide((current) => Math.max(0, Math.min(slides.length - 1, current + step)));

  return (
    <div className="space-y-6">
      {/* 6-Slide Interactive Reveal Stage */}
      <section
        aria-label="Traveller Class reveal"
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
          event.preventDefault();
          move(event.key === "ArrowRight" ? 1 : -1);
        }}
        className="paper-cover relative overflow-hidden rounded-3xl border border-[var(--line)] bg-[#202D48] p-5 text-[#FCF8F2] shadow-xl sm:p-10"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono-code text-[11px] uppercase tracking-[0.14em] text-[#F3C9AD]">
            {active.kicker}
          </span>
          <span className="wordmark text-lg text-[#FCF8F2]/85">Travel Memories</span>
        </div>

        {/* Progress bars */}
        <div className="mt-2 grid grid-cols-6 gap-1.5">
          {slides.map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setSlide(idx)}
              aria-label={`Jump to slide ${idx + 1}`}
              aria-current={idx === slide ? "step" : undefined}
              className="flex h-6 items-center rounded-full"
            >
              <span className={`h-1.5 w-full rounded-full transition ${idx <= slide ? "bg-[#F3C9AD]" : "bg-[#FCF8F2]/20"}`} />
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
            <p className="font-mono-code break-words text-lg text-[#F3C9AD]">{active.metric}</p>
            <p className="max-w-xl text-sm leading-relaxed text-[#FCF8F2]/80">{active.body}</p>
            {active.isFinal && score.runnerUpClass ? (
              <p className="font-mono-code text-xs uppercase tracking-[0.1em] text-[#DCEAF2]">
                Runner-up class: {score.runnerUpClass.name}
              </p>
            ) : null}
          </div>

          {active.isFinal ? <div className="flex justify-center md:col-span-4">
            <div className="flex h-24 w-24 items-center justify-center rounded-3xl border border-[#F3C9AD]/35 bg-[#FCF8F2]/10 p-3 sm:h-36 sm:w-36">
              <img
                src={score.travellerClass.mascotAsset}
                alt={score.travellerClass.name}
                className="h-full w-full object-contain"
              />
            </div>
          </div> : null}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#FCF8F2]/15 pt-4">
          <div className="flex gap-2">
            <button
              type="button"
              disabled={slide === 0}
              onClick={() => move(-1)}
              className="font-mono-code inline-flex min-h-11 items-center gap-1 rounded-full border border-[#FCF8F2]/25 px-3 py-2 text-xs uppercase disabled:opacity-35"
            >
              <ChevronLeft className="h-4 w-4" /> Prev
            </button>
            <button
              type="button"
              disabled={slide === slides.length - 1}
              onClick={() => move(1)}
              className="font-mono-code inline-flex min-h-11 items-center gap-1 rounded-full bg-[#BD503E] px-3 py-2 text-xs uppercase text-[#FCF8F2] disabled:cursor-not-allowed disabled:bg-[#FCF8F2]/10 disabled:text-[#FCF8F2]/35"
            >
              Next <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {!active.isFinal ? (
            <button type="button" onClick={() => setSlide(slides.length - 1)} className="min-h-11 px-2 text-xs underline underline-offset-4">
              Skip to class
            </button>
          ) : onShare ? (
            <button
              type="button"
              onClick={onShare}
              className="font-mono-code inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[#FCF8F2] px-3 py-2 text-xs uppercase tracking-[0.06em] text-[#202D48]"
            >
              <Share2 className="h-3.5 w-3.5" /> Share your card
            </button>
          ) : null}
        </div>
      </section>

      {/* Transparent Score Formula Breakdown */}
      {showBreakdown ? <div className="rounded-3xl border border-[var(--line)] bg-[var(--paper)] p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-mono-code text-[11px] uppercase tracking-[0.14em] text-[var(--coral)]">
              TRANSPARENT SCORE FORMULA
            </p>
            <h3 className="font-display text-2xl text-[var(--ink)]">
              {score.total} pts · {score.tier}
            </h3>
          </div>
          <span className="font-mono-code inline-flex items-center gap-1 rounded-full bg-[var(--paper-warm)] px-3 py-1 text-[11px] uppercase text-[var(--ink-soft)]">
            <Sparkles className="h-3.5 w-3.5 text-[var(--coral)]" /> Rarity dataset: rarity_2019_v1
          </span>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <BreakdownPill label="Countries" pts={score.countriesPoints} />
          <BreakdownPill label="Continents" pts={score.continentsPoints} />
          <BreakdownPill label="Real Ink" pts={score.inkPoints} />
          <BreakdownPill label="Flights" pts={score.flightsPoints} />
          <BreakdownPill label="Borders" pts={score.bordersPoints} />
          <BreakdownPill label="Memories" pts={score.memoriesPoints} />
        </div>
      </div> : null}
    </div>
  );
}

function BreakdownPill({ label, pts }: { label: string; pts: number }) {
  return (
    <div className="rounded-2xl border border-[var(--line)] bg-[var(--paper-warm)] p-3.5">
      <p className="font-mono-code text-[10.5px] uppercase tracking-[0.12em] text-[var(--ink-soft)]">
        {label}
      </p>
      <p className="font-display mt-1 text-2xl text-[var(--ink)]">+{Math.round(pts)}</p>
    </div>
  );
}
