"use client";

import React, { useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Menu, Moon, Pencil, Settings, Stamp, Sun, X } from "lucide-react";
import { usePassports } from "@/lib/passport-store";
import { createClient } from "@/lib/supabase/client";
import { signInHref } from "@/lib/auth-routing";
import type { AccountLink } from "@/components/AccountMenu";
import { Button } from "@/components/ui/button";

const NAV_LINKS = [
  { href: "/@demo", label: "Explore a passport" },
  { href: "/classes", label: "Traveller types" },
  { href: "/leaderboards", label: "Leaderboards" },
  { href: "/compare", label: "Compare" },
];

const AccountMenu = dynamic(() => import("./AccountMenu").then((module) => module.AccountMenu));
const MobileNav = dynamic(() => import("./MobileNav").then((module) => module.MobileNav), { ssr: false });

function accountLinks(username: string): AccountLink[] {
  return [
    { href: `/@${username}`, label: "View my passport", icon: Stamp },
    { href: "/onboarding?edit=1", label: "Edit passport", icon: Pencil },
    { href: "/account", label: "Account settings", icon: Settings },
  ];
}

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
  const { activeUsername, activePassport, signedIn } = usePassports();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileNavLoaded, setMobileNavLoaded] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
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
          {signedIn && activeUsername ? (
            <AccountMenu
              username={activeUsername}
              displayName={activePassport?.profile.displayName ?? activeUsername}
              avatarUrl={activePassport?.profile.avatarUrl}
              passport={activePassport}
              links={accountLinks(activeUsername)}
              signingOut={signingOut}
              onSignOut={signOut}
            />
          ) : showCta ? (
            <Button asChild size="compact">
              <Link prefetch={false} href={ctaHref}>
                {ctaLabel}
              </Link>
            </Button>
          ) : null}
          <TimeToggle />
        </div>

        {/* Mobile actions: compact single-line Sign up pill + accessible menu toggle */}
        <div className="site-header-actions flex items-center gap-2 xl:hidden">
          {showCta ? <Button asChild size="compact" className="site-header-signup">
            <Link prefetch={false} href={ctaHref}>
              <span className="max-w-[27vw] truncate">{activeUsername ? `@${activeUsername}` : "Sign up"}</span>
            </Link>
          </Button> : null}
          <TimeToggle />
          <button
            ref={menuButtonRef}
            type="button"
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-haspopup="dialog"
            aria-expanded={mobileOpen}
            onClick={() => { setMobileNavLoaded(true); setMobileOpen((open) => !open); }}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--line)] text-[var(--ink)]"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
          {/* Loaded on the first tap, so the Sheet isn't in the initial bundle. */}
          {mobileNavLoaded ? (
            <MobileNav
              open={mobileOpen}
              onOpenChange={setMobileOpen}
              returnFocusTo={menuButtonRef}
              navLinks={NAV_LINKS}
              accountLinks={signedIn && activeUsername ? accountLinks(activeUsername) : null}
              signingOut={signingOut}
              onSignOut={signOut}
              ctaHref={ctaHref}
              ctaLabel={ctaLabel}
            />
          ) : null}
        </div>
      </div>

      {signOutFailed && signedIn ? <p role="alert" className="px-4 pb-2 text-center text-sm text-[var(--coral-deep)]">Couldn’t sign out. Please try again.</p> : null}
    </header>
  );
}
