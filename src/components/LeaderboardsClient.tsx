"use client";

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { CountryFlag } from "@/components/CountryFlag";
import { fetchLeaderboard } from "@/lib/leaderboard-fetch";
import Link from "next/link";
import { ArrowRight, Info } from "lucide-react";
import { DEMO_LEADERBOARD, type LeaderboardEntry } from "@/lib/demo-data";
import { getCountryByCode } from "@/lib/countries";
import { createClient } from "@/lib/supabase/client";
import { rankLeaderboard, type LeaderboardTimeframe } from "@/lib/leaderboard";
import { TRAVELLER_CLASSES } from "@/lib/scoring";
import { usePassports } from "@/lib/passport-store";

type Scope = "Following" | "Country" | "Global";

export default function LeaderboardsClient() {
  const { allProfiles, activeUsername, accountEnabled, getPassport } = usePassports();
  const [scope, setScope] = useState<Scope>("Global");
  const [timeframe, setTimeframe] = useState<LeaderboardTimeframe>("all");
  const [publicEntries, setPublicEntries] = useState<LeaderboardEntry[]>([]);
  const [following, setFollowing] = useState<string[]>([]);
  const [loadError, setLoadError] = useState(false);
  const activeProfile = activeUsername ? getPassport(activeUsername)?.profile : null;
  const country = getCountryByCode(activeProfile?.homeCountryCode ?? "IN");
  const SCOPES: { id: Scope; label: string }[] = [
    { id: "Following", label: "Following" },
    { id: "Country", label: country ? country.name : "Home country" },
    { id: "Global", label: "Global" },
  ];
  useEffect(() => {
    if (!accountEnabled) return;
    const controller = new AbortController();
    setLoadError(false);
    void fetchLeaderboard(controller.signal, activeProfile?.homeCountryCode).then(entries => {
      if (!controller.signal.aborted) setPublicEntries(entries);
    }).catch(() => { if (!controller.signal.aborted) setLoadError(true); });
    const client = createClient();
    setFollowing([]);
    if (client && activeProfile?.id) {
      void client.from("follows").select("following_id").eq("follower_id", activeProfile.id).then(({ data, error }) => {
        if (controller.signal.aborted) return;
        if (error) setLoadError(true);
        else setFollowing((data ?? []).map(row => row.following_id));
      });
    }
    return () => controller.abort();
  }, [accountEnabled, activeProfile?.id, activeProfile?.homeCountryCode]);

  const entries = useMemo(
    () => rankLeaderboard(accountEnabled ? publicEntries : [
      ...new Map(Object.values(DEMO_LEADERBOARD).flat().map(entry => [entry.username, entry])).values(),
    ], allProfiles, timeframe, activeUsername).filter(entry => {
      if (scope === "Country") return entry.homeCountryCode === (country?.code ?? "IN");
      if (scope === "Following") return accountEnabled
        ? entry.username === activeUsername || Boolean(entry.profileId && following.includes(entry.profileId))
        : entry.username === activeUsername || DEMO_LEADERBOARD.Following.some(friend => friend.username === entry.username);
      return true;
    }),
    [accountEnabled, publicEntries, scope, timeframe, allProfiles, activeUsername, country?.code, following],
  );
  const visibleEntries = entries.slice(0, 50);
  const currentEntry = entries.find(entry => entry.isCurrentUser);
  if (currentEntry && !visibleEntries.includes(currentEntry)) visibleEntries.push(currentEntry);
  const you = activeUsername && getPassport(activeUsername) ? activeUsername : entries.find((e) => e.isCurrentUser)?.username;

  const segment = (pressed: boolean) =>
    `whitespace-nowrap rounded-full px-[19px] py-2.5 text-xs font-semibold transition ${
      pressed ? "bg-[var(--ink)] text-[var(--paper)]" : "text-[var(--ink)] hover:bg-[var(--paper)]"
    }`;

  return (
    <main className="mx-auto max-w-4xl px-4 pb-16 pt-10 sm:px-6">
      <div className="mb-10 flex max-w-[880px] flex-col gap-5">
        <p className="font-mono-code text-xs uppercase tracking-[0.14em] text-[var(--coral)]">
          YOUR WORLD, WITH COMPANY
        </p>
        <h1 className="font-display text-4xl leading-tight text-[var(--ink)] sm:text-5xl">
          A well-travelled circle.
        </h1>
        <p className="max-w-[650px] text-[var(--ink-soft)]">
          Find inspiration among publicly shared journeys.
        </p>
      </div>

      <div className="mb-9 flex flex-wrap justify-between gap-5">
        <div
          className="inline-flex w-full max-w-full gap-1 rounded-full border border-[var(--rule)] bg-[var(--paper-warm)] p-1 sm:w-auto"
          aria-label="Leaderboard scope"
        >
          {SCOPES.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              aria-pressed={scope === id}
              aria-label={label}
              onClick={() => setScope(id)}
              className={`${segment(scope === id)} ${id === "Country" ? "min-w-0 flex-1" : "shrink-0"}`}
            >
              <span className="block truncate">{id === "Country" && country ? <CountryFlag code={country.code} /> : null} {label}</span>
            </button>
          ))}
        </div>
        <div
          className="inline-flex max-w-full gap-1 rounded-full border border-[var(--rule)] bg-[var(--paper-warm)] p-1"
          aria-label="Leaderboard period"
        >
          {(["all", "year"] as LeaderboardTimeframe[]).map((tf) => (
            <button
              key={tf}
              type="button"
              aria-pressed={timeframe === tf}
              onClick={() => setTimeframe(tf)}
              className={segment(timeframe === tf)}
            >
              {tf === "all" ? "All time" : "This year"}
            </button>
          ))}
        </div>
      </div>

      {loadError ? <p role="status" className="mb-4 text-sm text-[var(--ink-soft)]">Public rankings couldn’t be loaded. Your passport is still shown; reload to try again.</p> : null}
      <ol className="mb-6 list-none p-0" data-testid="leaderboard-list">
        {visibleEntries.map((entry) => {
          const profile = getPassport(entry.username);
          const linkable = profile && profile.profile.visibility !== "private";
          return (
            <li
              key={entry.username}
              className={`flex items-center gap-4 rounded-xl border-b border-[var(--rule)] px-4 py-5 sm:gap-[22px] sm:px-6 ${
                entry.isCurrentUser ? "leaderboard-current border-transparent bg-[var(--apricot)]" : ""
              }`}
            >
              <span className="font-mono-code w-5 text-xs text-[var(--ink-soft)]">
                {String(entries.indexOf(entry) + 1).padStart(2, "0")}
              </span>
              <img
                src={entry.mascotAsset}
                alt={entry.className}
                className="h-12 w-12 shrink-0 object-contain sm:h-16 sm:w-16"
              />
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <strong className="text-[17px] font-semibold text-[var(--ink)] [overflow-wrap:anywhere]">
                  {linkable ? (
                    <Link prefetch={false} href={`/@${entry.username}`} className="hover:underline">
                      {entry.displayName}
                    </Link>
                  ) : (
                    entry.displayName
                  )}
                  {entry.isCurrentUser && (
                    <span className="ml-1.5 rounded-full bg-[var(--paper)] px-2 py-0.5 text-[10px] text-[var(--ink)]">you</span>
                  )}
                </strong>
                <div className="flex flex-wrap items-center gap-x-1 text-[11px] text-[var(--ink-soft)]">
                  <CountryFlag code={entry.homeCountryCode} /> {getCountryByCode(entry.homeCountryCode)?.name ?? entry.homeCountryCode} ·
                  <span>{entry.className}</span>
                  <ClassDetails classId={entry.classId} className={entry.className} />
                </div>
              </div>
              <div className="flex flex-col gap-1 text-right">
                <strong className="lining-tabular text-[22px] font-semibold tracking-[-0.04em] text-[var(--ink)]">
                  {entry.score.toLocaleString("en-US")}
                </strong>
                <span className="text-[10px] text-[var(--ink-soft)]">{entry.tier}</span>
              </div>
            </li>
          );
        })}
      </ol>

      <p className="text-xs leading-relaxed text-[var(--ink-soft)]">
        {accountEnabled ? "Top 50 eligible public entries." : "Demo leaderboard."} Scores use self-reported travel plus reviewed ink bonuses.
        <br />
        Country rankings group travellers by home country.
      </p>

      <div className="mt-8 flex justify-center">
        <Link prefetch={false} href={`/compare?left=${encodeURIComponent(you ?? "demo")}`}
          className="inline-flex items-center gap-2 rounded-full border border-[var(--ink)] px-6 py-3.5 text-sm font-semibold text-[var(--ink)] transition hover:bg-[var(--ink)] hover:text-[var(--paper)]"
        >
          Compare with a friend
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </main>
  );
}

function ClassDetails({ classId, className }: { classId: string; className: string }) {
  const classInfo = TRAVELLER_CLASSES.find((travellerClass) => travellerClass.id === classId);
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const suppressFocusOpen = useRef(false);
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [position, setPosition] = useState<{
    left: number;
    top?: number;
    bottom?: number;
    width: number;
    maxHeight: number;
  }>({ left: 16, top: 16, width: 288, maxHeight: 240 });

  const clearCloseTimer = useCallback(() => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = null;
  }, []);
  const close = useCallback(() => {
    clearCloseTimer();
    setOpen(false);
    setPinned(false);
  }, [clearCloseTimer]);
  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const gutter = Math.min(16, Math.max(0, (window.innerWidth - 1) / 2));
    const width = Math.max(1, Math.min(288, window.innerWidth - gutter * 2));
    const left = Math.max(gutter, Math.min(rect.left + rect.width / 2 - width / 2, window.innerWidth - width - gutter));
    const availableBelow = Math.max(0, window.innerHeight - rect.bottom - gutter);
    const availableAbove = Math.max(0, rect.top - gutter);
    const placeBelow = availableBelow >= 160 || availableBelow >= availableAbove;
    setPosition({
      left,
      top: placeBelow ? rect.bottom : undefined,
      bottom: placeBelow ? undefined : window.innerHeight - rect.top,
      width,
      maxHeight: Math.max(1, placeBelow ? availableBelow : availableAbove),
    });
  }, []);
  const show = useCallback(() => {
    clearCloseTimer();
    updatePosition();
    setOpen(true);
  }, [clearCloseTimer, updatePosition]);
  const scheduleClose = useCallback(() => {
    clearCloseTimer();
    closeTimer.current = setTimeout(() => {
      if (pinned || rootRef.current?.contains(document.activeElement)) return;
      close();
    }, 120);
  }, [clearCloseTimer, close, pinned]);
  const togglePinned = useCallback(() => {
    clearCloseTimer();
    if (pinned) {
      close();
      return;
    }
    show();
    setPinned(true);
  }, [clearCloseTimer, close, pinned, show]);

  useEffect(() => () => clearCloseTimer(), [clearCloseTimer]);
  useEffect(() => {
    if (!open) return;
    const dismissOutside = (event: Event) => {
      if (!rootRef.current?.contains(event.target as Node)) close();
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      close();
      const trigger = triggerRef.current;
      if (trigger && document.activeElement !== trigger) {
        suppressFocusOpen.current = true;
        trigger.focus();
      } else {
        suppressFocusOpen.current = false;
      }
    };
    window.addEventListener("pointerdown", dismissOutside);
    window.addEventListener("focusin", dismissOutside);
    window.addEventListener("keydown", handleEscape);
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      window.removeEventListener("pointerdown", dismissOutside);
      window.removeEventListener("focusin", dismissOutside);
      window.removeEventListener("keydown", handleEscape);
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [open, close, updatePosition]);

  if (!classInfo) return null;

  return (
    <div
      ref={rootRef}
      className="relative inline-flex align-middle"
      onPointerEnter={(event) => { if (event.pointerType !== "touch") show(); }}
      onPointerLeave={scheduleClose}
    >
      <button
        ref={triggerRef}
        type="button"
        aria-label={`About ${className} class`}
        aria-expanded={open}
        aria-controls={panelId}
        aria-haspopup="dialog"
        onFocus={() => {
          if (suppressFocusOpen.current) {
            suppressFocusOpen.current = false;
            return;
          }
          show();
        }}
        onPointerEnter={(event) => { if (event.pointerType !== "touch") show(); }}
        onClick={togglePinned}
        className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--ink-soft)] hover:bg-[var(--paper-warm)] hover:text-[var(--ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--coral)]"
      >
        <Info className="h-4 w-4" aria-hidden="true" />
      </button>
      {open ? <div
        id={panelId}
        role="dialog"
        aria-label={`${classInfo.name} class information`}
        onPointerEnter={show}
        onPointerLeave={scheduleClose}
        style={{ position: "fixed", left: position.left, top: position.top, bottom: position.bottom, width: position.width, maxHeight: position.maxHeight }}
        className="z-50 overflow-y-auto rounded-2xl border border-[var(--rule)] bg-[var(--paper)] p-4 text-left shadow-xl"
      >
        <div className="flex items-center gap-3">
          <img src={classInfo.mascotAsset} alt="" className="h-12 w-12 shrink-0 object-contain" />
          <div>
            <p className="font-display text-base text-[var(--ink)]">{classInfo.name}</p>
            <p className="text-xs text-[var(--ink-soft)]">{classInfo.oneLiner}</p>
          </div>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-[var(--ink-soft)]">{classInfo.rule}</p>
        <Link prefetch={false} href="/classes" className="font-mono-code mt-3 inline-flex min-h-9 items-center text-[10px] uppercase tracking-[0.1em] text-[var(--coral)] underline underline-offset-4">
          See all classes
        </Link>
      </div> : null}
    </div>
  );
}
