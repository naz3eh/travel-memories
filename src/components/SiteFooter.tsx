import React from "react";
import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-[var(--line)] bg-[var(--paper-warm)]">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-center md:justify-between">
        <div className="space-y-1.5">
          <Link prefetch={false} href="/" className="wordmark text-[22px] text-[var(--ink)]">
            Travel Memories
          </Link>
          <p className="text-sm text-[var(--ink-soft)]">
            Made for the places that stay with you.
          </p>
        </div>

        <nav
          aria-label="Footer navigation"
          className="flex flex-wrap items-center gap-x-6 gap-y-2"
        >
          <Link prefetch={false} href="/how-it-works" className="font-mono-code text-xs uppercase tracking-[0.12em] text-[var(--ink)]">How it works</Link>
          <Link prefetch={false} href="/@demo"
            className="font-mono-code text-[12px] uppercase tracking-[0.12em] text-[var(--ink)] opacity-80 hover:opacity-100"
          >
            Explore a passport
          </Link>
          <Link prefetch={false} href="/classes"
            className="font-mono-code text-[12px] uppercase tracking-[0.12em] text-[var(--ink)] opacity-80 hover:opacity-100"
          >
            Traveller types
          </Link>
          <Link prefetch={false} href="/leaderboards"
            className="font-mono-code text-[12px] uppercase tracking-[0.12em] text-[var(--ink)] opacity-80 hover:opacity-100"
          >
            Leaderboards
          </Link>
          <Link prefetch={false} href="/onboarding"
            className="font-mono-code text-[12px] uppercase tracking-[0.12em] text-[var(--ink)] opacity-80 hover:opacity-100"
          >
            Create my passport
          </Link>
        </nav>
      </div>
    </footer>
  );
}
