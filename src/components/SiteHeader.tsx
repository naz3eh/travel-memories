"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Menu, Moon, Sun, X } from "lucide-react";
import { usePassports } from "@/lib/passport-store";
import { createClient } from "@/lib/supabase/client";

const NAV_LINKS = [
  { href: "/@demo", label: "Explore a passport" },
  { href: "/classes", label: "Traveller types" },
  { href: "/leaderboards", label: "Leaderboards" },
  { href: "/@demo/vs/@maya", label: "Compare" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { activeUsername, signedIn, themeMode, toggleTheme } = usePassports();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutFailed, setSignOutFailed] = useState(false);

  const ctaHref = activeUsername ? `/@${activeUsername}` : "/onboarding";
  const ctaLabel = activeUsername ? `@${activeUsername}` : "Create my passport";
  const showCta = activeUsername || pathname !== "/onboarding";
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
    <header className="sticky top-0 z-40 border-b border-[var(--line)] bg-[var(--paper)]/92 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        {/* Approved Wordmark: Fraunces italic, weight 500, SOFT 100, WONK 0, plain text, no logo mark, no trailing period */}
        <Link
          href="/"
          className="wordmark text-[20px] leading-none text-[var(--ink)] transition-opacity hover:opacity-85 sm:text-[24px]"
        >
          Travel Memories
        </Link>

        {/* Desktop Nav: IBM Plex Mono, uppercase, 12-13px, letter-spacing 0.12em, ink-navy 80% -> 100% */}
        <nav aria-label="Primary navigation" className="hidden items-center gap-7 md:flex">
          {NAV_LINKS.map((item) => {
            const isActive =
              pathname === item.href ||
              (item.href === "/@demo" && pathname.startsWith("/u/demo"));
            return (
              <Link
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

        <div className="hidden items-center gap-3 md:flex">
          {signOutButton}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={themeMode === "day" ? "Switch to Night Flight mode" : "Switch to Day Paper mode"}
            title={themeMode === "day" ? "Night Flight mode" : "Day Paper mode"}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--line)] text-[var(--ink)] opacity-80 transition hover:opacity-100"
          >
            {themeMode === "day" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </button>

          {showCta ? <Link
            href={ctaHref}
            className="inline-flex items-center rounded-full bg-[var(--coral)] px-4 py-2 text-[13.5px] font-semibold text-[#FCF8F2] transition hover:bg-[var(--coral-deep)]"
          >
            {ctaLabel}
          </Link> : null}
        </div>

        {/* Mobile actions: compact single-line Sign up pill + accessible menu toggle */}
        <div className="flex items-center gap-2 md:hidden">
          {showCta ? <Link
            href={ctaHref}
            className="inline-flex items-center whitespace-nowrap rounded-full bg-[var(--coral)] px-3.5 py-1.5 text-[12.5px] font-semibold text-[#FCF8F2] transition hover:bg-[var(--coral-deep)]"
          >
            <span className="max-w-[27vw] truncate">{activeUsername ? `@${activeUsername}` : "Sign up"}</span>
          </Link> : null}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle night flight mode"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--line)] text-[var(--ink)]"
          >
            {themeMode === "day" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--line)] text-[var(--ink)]"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer: same wordmark + Plex Mono uppercase nav treatment */}
      {mobileOpen ? (
        <div className="border-t border-[var(--line)] bg-[var(--paper)] px-4 py-5 md:hidden">
          <nav className="flex flex-col gap-4">
            {signOutButton}
            {NAV_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="font-mono-code text-[13px] uppercase tracking-[0.12em] text-[var(--ink)] opacity-85 hover:opacity-100"
              >
                {item.label}
              </Link>
            ))}
            <Link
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
