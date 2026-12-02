"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Menu, Moon, Sun, X } from "lucide-react";
import { usePassports } from "@/lib/passport-store";
import { createClient } from "@/lib/supabase/client";
import { signInHref } from "@/lib/auth-routing";

const NAV_LINKS = [
  { href: "/@demo", label: "Explore a passport" },
  { href: "/classes", label: "Traveller types" },
  { href: "/leaderboards", label: "Leaderboards" },
  { href: "/compare", label: "Compare" },
];

function TimeToggle() {
  const { themeMode, toggleTheme } = usePassports();
  const night = themeMode === "night";
  return <button type="button" onClick={toggleTheme} aria-pressed={night}
    aria-label={`${night ? "Night" : "Day"} theme: switch to ${night ? "day" : "night"}`}
    className="time-pill">
    {night ? <Moon size={17} aria-hidden="true" /> : <Sun size={17} aria-hidden="true" />}
    <span>{night ? "Night" : "Day"}</span>
  </button>;
}

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { activeUsername, signedIn } = usePassports();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutFailed, setSignOutFailed] = useState(false);

  const ctaHref = activeUsername ? `/@${activeUsername}` : signInHref(pathname.startsWith("/compare") ? pathname : null);
  const ctaLabel = activeUsername ? `@${activeUsername}` : "Create my passport";
  const showCta = activeUsername || !pathname.startsWith("/onboarding");
  const signOut = async () => {
    const client = createClient();
    if (!client || signingOut) return;
    setSigningOut(true);
    setSignOutFailed(false);
    try {
      const { error } = await client.auth.signOut({ scope: "local" });
      if (error) throw error;
      setMobileOpen(false);
      router.replace("/onboarding");
    } catch {
      setSignOutFailed(true);
    } finally {
      setSigningOut(false);
    }
  };
  const signOutButton = signedIn ? (
    <button type="button" disabled={signingOut} onClick={signOut}
      className="text-sm font-semibold text-[var(--ink)] underline underline-offset-4">
      {signingOut ? "Signing out…" : "Sign out"}
    </button>
  ) : null;

  return (
    <header className={`site-header z-40 backdrop-blur-md ${pathname === "/" ? "landing-header relative" : "sticky top-0"}`}>
      <div className="site-header-row mx-auto flex h-20 max-w-[1380px] items-center justify-between gap-3 px-4 sm:px-7 xl:h-24">
        {/* Approved Wordmark: Fraunces italic, weight 500, SOFT 100, WONK 0, plain text, no logo mark, no trailing period */}
        <Link
          prefetch={false}
          href="/"
          className="wordmark text-[20px] leading-none text-[var(--ink)] transition-opacity hover:opacity-85 sm:text-[24px]"
        >
          Travel Memories
        </Link>

        {/* Desktop Nav: IBM Plex Mono, uppercase, 12-13px, letter-spacing 0.12em, ink-navy 80% -> 100% */}
        <nav aria-label="Primary navigation" className="hidden items-center gap-6 xl:flex">
          {NAV_LINKS.map((item) => {
            const isActive =
              pathname === item.href ||
              (item.href === "/@demo" && pathname.startsWith("/u/demo"));
            return (
              <Link
                prefetch={false}
                key={item.href}
                href={item.href}
                className={`font-mono-code text-[12.5px] uppercase tracking-[0.12em] transition-opacity ${
                  isActive
                    ? "text-[var(--ink)] opacity-100 underline decoration-[var(--coral)] decoration-2 underline-offset-8"
                    : "text-[var(--ink)] opacity-80 hover:opacity-100"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-3 xl:flex">
          {signedIn ? <details className="relative text-sm font-semibold text-[var(--ink)]">
            <summary className="cursor-pointer py-3">Account</summary>
            <div className="absolute right-0 top-full z-50 grid min-w-44 gap-4 rounded-xl border border-[var(--rule)] bg-[var(--paper)] p-5 shadow-lg"
              onClick={event => { if ((event.target as HTMLElement).closest("a,button")) event.currentTarget.closest("details")?.removeAttribute("open"); }}>
              {activeUsername ? <Link prefetch={false} href="/onboarding?edit=1">Edit passport</Link> : null}
              <Link prefetch={false} href="/account">Account settings</Link>
              {signOutButton}
            </div>
          </details> : null}
          <TimeToggle />

          {showCta ? <Link
            prefetch={false}
            href={ctaHref}
            className="journal-button compact"
          >
            {ctaLabel}
          </Link> : null}
        </div>

        {/* Mobile actions: compact single-line Sign up pill + accessible menu toggle */}
        <div className="site-header-actions flex items-center gap-2 xl:hidden">
          {showCta ? <Link
            prefetch={false}
            href={ctaHref}
            className="site-header-signup journal-button compact"
          >
            <span className="max-w-[27vw] truncate">{activeUsername ? `@${activeUsername}` : "Sign up"}</span>
          </Link> : null}
          <TimeToggle />
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            aria-controls="mobile-navigation"
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--line)] text-[var(--ink)]"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer: same wordmark + Plex Mono uppercase nav treatment */}
      {mobileOpen ? (
        <div id="mobile-navigation" className="border-t border-[var(--line)] bg-[var(--paper)] px-4 py-5 xl:hidden">
          <nav aria-label="Mobile navigation" className="flex flex-col gap-4">
            {activeUsername ? <Link prefetch={false} href="/onboarding?edit=1" onClick={() => setMobileOpen(false)} className="text-sm font-semibold text-[var(--ink)] underline underline-offset-4">Edit passport</Link> : null}
            {signedIn ? <Link prefetch={false} href="/account" onClick={() => setMobileOpen(false)} className="text-sm font-semibold text-[var(--ink)] underline underline-offset-4">Account settings</Link> : null}
            {signOutButton}
            {NAV_LINKS.map((item) => (
              <Link
                prefetch={false}
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="font-mono-code text-[13px] uppercase tracking-[0.12em] text-[var(--ink)] opacity-85 hover:opacity-100"
              >
                {item.label}
              </Link>
            ))}
            <Link
              prefetch={false}
              href={ctaHref}
              onClick={() => setMobileOpen(false)}
              className="font-mono-code mt-2 inline-flex justify-center rounded-full bg-[var(--coral)] px-4 py-3 text-[12px] uppercase tracking-[0.1em] text-[#FCF8F2]"
            >
              {ctaLabel}
            </Link>
          </nav>
        </div>
      ) : null}
      {signOutFailed && signedIn ? <p role="alert" className="px-4 pb-2 text-center text-sm text-[var(--coral-deep)]">Couldn’t sign out. Please try again.</p> : null}
    </header>
  );
}
