"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Camera, Globe2, Plane, ShieldCheck, Sparkles } from "lucide-react";
import { TravelGlobe } from "@/components/TravelGlobe";
import { SplitFlapCounter } from "@/components/SplitFlapCounter";
import { DEMO_SAM_DATA } from "@/lib/demo-data";
import { calculateTravellerScore, TRAVELLER_CLASSES } from "@/lib/scoring";

const SAMPLE_STAMPS = [
  { src: "/assets/samples/japan-entry-real.webp", label: "Japan · NRT", badge: "Real ink" },
  { src: "/assets/samples/morocco-real.webp", label: "Morocco · RAK", badge: "Real ink" },
  { src: "/assets/stamps/05-iceland.svg", label: "Iceland · KEF", badge: "Illustrated" },
  { src: "/assets/stamps/09-peru.svg", label: "Peru · LIM", badge: "Illustrated" },
];

export default function HomePage() {
  const samScore = calculateTravellerScore(DEMO_SAM_DATA);

  return (
    <main className="mx-auto max-w-6xl px-4 pb-12 pt-8 sm:px-6 sm:pt-12">
      {/* Hero */}
      <section className="grid items-center gap-10 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-6">
          <p className="font-mono-code inline-flex items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--paper-warm)] px-3.5 py-1.5 text-[11px] uppercase tracking-[0.14em] text-[var(--ink-soft)]">
            <Sparkles className="h-3.5 w-3.5 text-[var(--coral)]" />
            Physical passport stamps are disappearing. Keep yours alive.
          </p>

          <h1 className="font-display text-5xl leading-[1.03] tracking-tight text-[var(--ink)] sm:text-6xl">
            Create memories.{" "}
            <span className="italic text-[var(--coral)]">Collect stamps.</span>
          </h1>

          <p className="max-w-xl text-base leading-relaxed text-[var(--ink-soft)] sm:text-lg">
            Your public travel passport at{" "}
            <span className="font-mono-code text-sm text-[var(--ink)]">
              travelmemories.com/@you
            </span>
            . Upload real immigration stamps with built-in passport redaction, log Flighty CSVs,
            keep POAP-style trip memories, and discover your Traveller Class.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              href="/onboarding"
              className="inline-flex items-center gap-2 rounded-full bg-[var(--coral)] px-6 py-3.5 text-sm font-semibold text-[#FCF8F2] shadow-sm transition hover:bg-[var(--coral-deep)]"
            >
              Create my passport
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/@demo"
              className="font-mono-code inline-flex items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--paper)] px-5 py-3.5 text-xs uppercase tracking-[0.12em] text-[var(--ink)] transition hover:border-[var(--ink)]"
            >
              Explore @demo
            </Link>
          </div>

          <p className="text-xs italic text-[var(--ink-soft)]">
            First stamp slams in under 30 seconds. Your passport already has trust issues with airport scanners, so we never expose your passport number.
          </p>
        </div>

        {/* Hero Visual: Live 3D Globe + Embossed Passport Teaser */}
        <div className="relative lg:col-span-6">
          <TravelGlobe
            visitedCountries={DEMO_SAM_DATA.visitedCountries}
            legs={DEMO_SAM_DATA.legs}
            height={420}
          />

          {/* Embossed Original Passport Cover Floating Badge (no real country emblem) */}
          <Link
            href="/@demo"
            className="group absolute -bottom-5 left-4 hidden items-center gap-3.5 rounded-2xl border border-[#F3C9AD]/35 bg-[#202D48] px-5 py-3.5 text-[#FCF8F2] shadow-xl transition hover:-translate-y-0.5 sm:flex"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#F3C9AD]/40 bg-[#F3C9AD]/10">
              <Globe2 className="h-5 w-5 text-[#F3C9AD]" />
            </div>
            <div>
              <p className="wordmark text-[17px] leading-tight text-[#FCF8F2]">
                Travel Memories
              </p>
              <p className="font-mono-code text-[10.5px] uppercase tracking-[0.12em] text-[#F3C9AD]">
                @demo · {samScore.tier} · {samScore.total} pts
              </p>
            </div>
          </Link>
        </div>
      </section>

      {/* Solari Departure-Board Stats Strip */}
      <section className="mt-16 rounded-3xl border border-[var(--line)] bg-[var(--paper-warm)] p-6 sm:p-8">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
          <p className="font-mono-code text-xs uppercase tracking-[0.14em] text-[var(--ink-soft)]">
            LIVE PASSPORT SPECIMEN · @DEMO (SAM PATEL)
          </p>
          <Link
            href="/@demo"
            className="font-mono-code text-xs uppercase tracking-[0.12em] text-[var(--coral)] hover:underline"
          >
            Open booklet →
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-6 sm:grid-cols-4">
          <SplitFlapCounter value={samScore.visitedCount} label="Countries" sublabel={`${samScore.worldPercent}% of the world`} />
          <SplitFlapCounter value={samScore.stampedCountriesCount} label="Real Ink Stamps" sublabel="EXIF stripped & redacted" />
          <SplitFlapCounter value={samScore.totalFlights} label="Flights Logged" sublabel={`${samScore.totalFlightKm.toLocaleString("en-US")} km`} />
          <SplitFlapCounter value={samScore.total} label="Traveller Score" sublabel={samScore.travellerClass.name} />
        </div>
      </section>

      {/* Soul of the Product: Real Immigration Stamps + Privacy Studio */}
      <section className="mt-16 grid items-center gap-10 lg:grid-cols-12">
        <div className="grid grid-cols-2 gap-4 lg:col-span-6">
          {SAMPLE_STAMPS.map((item) => (
            <div
              key={item.label}
              className="flex flex-col items-center gap-3 rounded-2xl border border-[var(--line)] bg-[var(--paper)] p-4 shadow-sm"
            >
              <div className="flex h-32 w-full items-center justify-center overflow-hidden rounded-xl bg-[var(--paper-warm)] p-2">
                <img
                  src={item.src}
                  alt={item.label}
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="flex w-full items-center justify-between">
                <span className="font-mono-code text-[11px] uppercase tracking-[0.08em] text-[var(--ink)]">
                  {item.label}
                </span>
                <span className="font-mono-code rounded-full bg-[var(--apricot)]/45 px-2 py-0.5 text-[10px] uppercase text-[var(--ink)]">
                  {item.badge}
                </span>
              </div>
            </div>
          ))}
        </div>

        <div className="space-y-5 lg:col-span-6">
          <p className="font-mono-code text-xs uppercase tracking-[0.14em] text-[var(--coral)]">
            THE SOUL OF THE PRODUCT
          </p>
          <h2 className="font-display text-3xl leading-tight text-[var(--ink)] sm:text-4xl">
            Real immigration ink,{" "}
            <span className="italic">never your private passport data.</span>
          </h2>
          <p className="text-[var(--ink-soft)] leading-relaxed">
            As e-gates and the EU Entry/Exit System phase out physical ink, the stamps already in
            your passport become irreplaceable. Snap a photo, crop and straighten it, blur any
            passport numbers or MRZ lines directly into pixels, and strip EXIF/GPS before it ever
            leaves your browser.
          </p>

          <ul className="space-y-3 text-sm text-[var(--ink)]">
            <li className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--coral)]" />
              <span>
                <strong>Pixel-baked redaction:</strong> real mosaic/solid pixel overwrite, never reversible CSS blur.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <Camera className="mt-0.5 h-4 w-4 shrink-0 text-[var(--coral)]" />
              <span>
                <strong>Two stamp kinds:</strong> real uploaded ink earns 1.5x–1.75x country credit; illustrated stamps fill any e-gate trip.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <Plane className="mt-0.5 h-4 w-4 shrink-0 text-[var(--coral)]" />
              <span>
                <strong>Flighty, OpenFlights &amp; myFR24 CSV import:</strong> PNR booking codes stripped automatically on import.
              </span>
            </li>
          </ul>
        </div>
      </section>

      {/* Traveller Classes Preview */}
      <section className="mt-16 rounded-3xl border border-[var(--line)] bg-[var(--paper)] p-6 sm:p-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1.5">
            <p className="font-mono-code text-xs uppercase tracking-[0.14em] text-[var(--coral)]">
              12 TRAVELLER CLASSES · 6 CABIN TIERS
            </p>
            <h2 className="font-display text-3xl text-[var(--ink)]">
              What kind of traveller are you?
            </h2>
          </div>
          <Link
            href="/classes"
            className="font-mono-code text-xs uppercase tracking-[0.12em] text-[var(--ink)] underline decoration-[var(--coral)] underline-offset-4"
          >
            See all 12 classes →
          </Link>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-6">
          {TRAVELLER_CLASSES.slice(0, 6).map((tc) => (
            <Link
              key={tc.id}
              href="/classes"
              className="flex flex-col items-center gap-2 rounded-2xl border border-[var(--line)] bg-[var(--paper-warm)] p-3.5 text-center transition hover:-translate-y-0.5 hover:border-[var(--coral)]"
            >
              <img src={tc.mascotAsset} alt={tc.name} className="h-14 w-14 object-contain" />
              <p className="text-xs font-semibold text-[var(--ink)]">{tc.name}</p>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
