"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronDown, LogOut, Menu, Moon, Pencil, Settings, Stamp, Sun, X } from "lucide-react";
import { usePassports } from "@/lib/passport-store";
import { createClient } from "@/lib/supabase/client";
import { signInHref } from "@/lib/auth-routing";
import { Button } from "@/components/ui/button";

const NAV_LINKS = [
  { href: "/@demo", label: "Explore a passport" },
  { href: "/classes", label: "Traveller types" },
  { href: "/leaderboards", label: "Leaderboards" },
  { href: "/compare", label: "Compare" },
];

const menuItemClass =
  "flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-[var(--ink)] hover:bg-[var(--paper-warm)] focus-visible:bg-[var(--paper-warm)] focus-visible:outline-2 focus-visible:outline-[var(--coral)]";

function accountLinks(username: string) {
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

function AccountMenu({ username, displayName, avatarUrl, signingOut, onSignOut }: {
  username: string;
  displayName: string;
  avatarUrl?: string;
  signingOut: boolean;
  onSignOut: () => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const close = (focusTrigger = false) => {
    setOpen(false);
    if (focusTrigger) triggerRef.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    menuRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close(true);
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const onMenuKeyDown = (event: React.KeyboardEvent) => {
    const items = Array.from(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not([disabled])') ?? []);
    const index = items.indexOf(document.activeElement as HTMLElement);
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const next = event.key === "ArrowDown" ? index + 1 : index - 1;
      items[(next + items.length) % items.length]?.focus();
    } else if (event.key === "Home") {
      event.preventDefault();
      items[0]?.focus();
    } else if (event.key === "End") {
      event.preventDefault();
      items[items.length - 1]?.focus();
    } else if (event.key === "Tab") {
      close();
    }
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls="account-menu"
        onClick={() => setOpen((value) => !value)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown") {
            event.preventDefault();
            setOpen(true);
          }
        }}
        className="inline-flex items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--paper)] py-1.5 pl-1.5 pr-3 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--paper-warm)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--coral)]"
      >
        {avatarUrl ? (
          <img src={avatarUrl} alt="" width={28} height={28} referrerPolicy="no-referrer"
            className="h-7 w-7 rounded-full object-cover" />
        ) : (
          <span aria-hidden="true"
            className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--coral)] text-xs font-bold text-[#FCF8F2]">
            {(displayName || username).charAt(0).toUpperCase()}
          </span>
        )}
        <span className="max-w-[180px] truncate">@{username}</span>
        <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>
      {open ? (
        <div
          ref={menuRef}
          id="account-menu"
          role="menu"
          aria-label="Account"
          onKeyDown={onMenuKeyDown}
          className="absolute right-0 top-full z-50 mt-2 w-56 rounded-2xl border border-[var(--line)] bg-[var(--paper-elevated)] p-1.5 shadow-lg"
        >
          {accountLinks(username).map(({ href, label, icon: ItemIcon }) => (
            <Link
              prefetch={false}
              key={href}
              href={href}
              role="menuitem"
              onClick={() => close()}
              className={menuItemClass}
            >
              <ItemIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
              {label}
            </Link>
          ))}
          <div role="separator" className="mx-2 my-1 border-t border-[var(--line)]" />
          <button
            type="button"
            role="menuitem"
            disabled={signingOut}
            onClick={() => { close(); onSignOut(); }}
            className={`${menuItemClass} text-[var(--ink-soft)]`}
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            {signingOut ? "Signing out…" : "Sign out"}
          </button>
        </div>
      ) : null}
    </div>
  );
}

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { activeUsername, activePassport, signedIn } = usePassports();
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
            {signedIn && activeUsername ? (
              <>
                {accountLinks(activeUsername).map(({ href, label, icon: ItemIcon }) => (
                  <Link
                    prefetch={false}
                    key={href}
                    href={href}
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center gap-2.5 text-sm font-semibold text-[var(--ink)]"
                  >
                    <ItemIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {label}
                  </Link>
                ))}
                <div className="border-t border-[var(--line)]" />
                <button
                  type="button"
                  disabled={signingOut}
                  onClick={signOut}
                  className="flex items-center gap-2.5 text-left text-sm font-semibold text-[var(--ink-soft)]"
                >
                  <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {signingOut ? "Signing out…" : "Sign out"}
                </button>
                <div className="border-t border-[var(--line)]" />
              </>
            ) : null}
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
