"use client";

import React, { useState } from "react";
import { ChevronLeft, ChevronRight, Share2, Sparkles } from "lucide-react";
import type { Profile, ScoreBreakdown } from "@/lib/types";

interface TravellerClassRevealProps {
  profile: Profile;
  score: ScoreBreakdown;
  onShare?: () => void;
}

export function TravellerClassReveal({
  profile,
  score,
  onShare,
}: TravellerClassRevealProps) {
  const [slide, setSlide] = useState(0);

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

  return (
    <div className="space-y-6">
      {/* 6-Slide Interactive Reveal Stage */}
      <div className="relative overflow-hidden rounded-3xl border border-[var(--line)] bg-[#202D48] p-6 text-[#FCF8F2] shadow-xl sm:p-10">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono-code text-[11px] uppercase tracking-[0.14em] text-[#F3C9AD]">
            {active.kicker}
          </span>
          <span className="wordmark text-lg text-[#FCF8F2]/85">Travel Memories</span>
        </div>

        {/* Progress bars */}
        <div className="mt-4 grid grid-cols-6 gap-1.5">
          {slides.map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setSlide(idx)}
              aria-label={`Jump to slide ${idx + 1}`}
              className={`h-1.5 rounded-full transition ${
                idx <= slide ? "bg-[#F3C9AD]" : "bg-[#FCF8F2]/20"
              }`}
            />
          ))}
        </div>

        <div className="mt-8 grid items-center gap-6 md:grid-cols-12">
          <div className="space-y-3 md:col-span-8">
            <h3 className="font-display text-3xl leading-tight sm:text-4xl">{active.title}</h3>
            <p className="font-mono-code text-lg text-[#F3C9AD]">{active.metric}</p>
            <p className="max-w-xl text-sm leading-relaxed text-[#FCF8F2]/80">{active.body}</p>
            {active.isFinal && score.runnerUpClass ? (
              <p className="font-mono-code text-xs uppercase tracking-[0.1em] text-[#DCEAF2]">
                Runner-up class: {score.runnerUpClass.name}
              </p>
            ) : null}
          </div>

          <div className="flex justify-center md:col-span-4">
            <div className="flex h-36 w-36 items-center justify-center rounded-3xl border border-[#F3C9AD]/35 bg-[#FCF8F2]/10 p-4">
              <img
                src={score.travellerClass.mascotAsset}
                alt={score.travellerClass.name}
                className="h-full w-full object-contain"
              />
            </div>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#FCF8F2]/15 pt-5">
          <div className="flex gap-2">
            <button
              type="button"
              disabled={slide === 0}
              onClick={() => setSlide((s) => Math.max(0, s - 1))}
              className="font-mono-code inline-flex items-center gap-1 rounded-full border border-[#FCF8F2]/25 px-3.5 py-2 text-xs uppercase disabled:opacity-35"
            >
              <ChevronLeft className="h-4 w-4" /> Prev
            </button>
            <button
              type="button"
              disabled={slide === slides.length - 1}
              onClick={() => setSlide((s) => Math.min(slides.length - 1, s + 1))}
              className="font-mono-code inline-flex items-center gap-1 rounded-full bg-[#BD503E] px-4 py-2 text-xs uppercase text-[#FCF8F2] disabled:opacity-45"
            >
              Next <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {onShare ? (
            <button
              type="button"
              onClick={onShare}
              className="font-mono-code inline-flex items-center gap-1.5 rounded-full bg-[#FCF8F2] px-4 py-2 text-xs uppercase tracking-[0.1em] text-[#202D48]"
            >
              <Share2 className="h-3.5 w-3.5" /> Share your card
            </button>
          ) : null}
        </div>
      </div>

      {/* Transparent Score Formula Breakdown */}
      <div className="rounded-3xl border border-[var(--line)] bg-[var(--paper)] p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-mono-code text-[11px] uppercase tracking-[0.14em] text-[var(--coral)]">
              TRANSPARENT SCORE FORMULA
            </p>
            <h4 className="font-display text-2xl text-[var(--ink)]">
              {score.total} pts · {score.tier}
            </h4>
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
      </div>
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
