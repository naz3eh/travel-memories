import React from "react";
import Link from "next/link";
import { TRAVELLER_CLASSES } from "@/lib/scoring";
import { Card } from "@/components/ui/card";

export const dynamic = "force-static";

const CABIN_TIERS = [
  { name: "Economy", range: "0 – 149 pts", note: "First stamps on the board." },
  { name: "Premium Economy", range: "150 – 499 pts", note: "Extra legroom and a few borders." },
  { name: "Business", range: "500 – 1,499 pts", note: "Cross-continental collector." },
  { name: "First", range: "1,500 – 3,999 pts", note: "Deep stamp album & long-haul miles." },
  { name: "Private Jet", range: "4,000+ pts", note: "Rare stamps across most of the map." },
  { name: "Orbit", range: "8,000+ pts & all 7 continents", note: "Secret tier. Includes Antarctica." },
];

export default function TravellerClassesPage() {
  return (
    <main className="mx-auto max-w-6xl px-4 pb-16 pt-10 sm:px-6">
      <div className="max-w-2xl space-y-3">
        <p className="font-mono-code text-xs uppercase tracking-[0.14em] text-[var(--coral)]">
          12 TRAVELLER CLASSES · 6 CABIN TIERS
        </p>
        <h1 className="font-display text-4xl text-[var(--ink)] sm:text-5xl">
          Every passport tells a different kind of story.
        </h1>
        <p className="text-base text-[var(--ink-soft)]">
          Your Traveller Class is earned from how you actually travel — real immigration ink,
          off-the-map rarity, land borders, long-haul flights, or quiet memories.
        </p>
      </div>

      {/* 12 Classes Grid */}
      <section className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {TRAVELLER_CLASSES.map((tc) => (
          <article
            key={tc.id}
            className="flex flex-col justify-between gap-4 rounded-3xl border border-[var(--line)] bg-[var(--paper)] p-5 shadow-sm"
          >
            <div className="flex items-start gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-[var(--line)] bg-[var(--paper-warm)] p-2">
                <img src={tc.mascotAsset} alt={tc.name} className="h-full w-full object-contain" />
              </div>
              <div>
                <h2 className="font-display text-xl text-[var(--ink)]">{tc.name}</h2>
                <p className="mt-0.5 text-xs font-medium text-[var(--coral)]">{tc.oneLiner}</p>
              </div>
            </div>
            <p className="text-sm leading-relaxed text-[var(--ink-soft)]">{tc.rule}</p>
          </article>
        ))}
      </section>

      {/* Cabin Tiers */}
      <Card asChild className="mt-14 bg-[var(--paper-warm)] p-6 sm:p-8"><section>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono-code text-xs uppercase tracking-[0.14em] text-[var(--coral)]">
              SCORE = COUNTRIES + CONTINENTS + INK + FLIGHTS + BORDERS + MEMORIES
            </p>
            <h2 className="font-display mt-1 text-3xl text-[var(--ink)]">Cabin Tiers</h2>
          </div>
          <Link
            href="/onboarding"
            className="rounded-full bg-[var(--coral)] px-5 py-2.5 text-xs font-semibold text-[#FCF8F2]"
          >
            Find my class
          </Link>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {CABIN_TIERS.map((tier) => (
            <div
              key={tier.name}
              className="rounded-2xl border border-[var(--line)] bg-[var(--paper)] p-4"
            >
              <p className="font-display text-xl text-[var(--ink)]">{tier.name}</p>
              <p className="font-mono-code mt-0.5 text-xs text-[var(--coral)]">{tier.range}</p>
              <p className="mt-2 text-xs text-[var(--ink-soft)]">{tier.note}</p>
            </div>
          ))}
        </div>
      </section></Card>
    </main>
  );
}
