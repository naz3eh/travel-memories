"use client";

import React, { useEffect, useMemo, useState } from "react";
import { CountryFlag } from "@/components/CountryFlag";
import { fetchLeaderboard } from "@/lib/leaderboard-fetch";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { DEMO_LEADERBOARD, type LeaderboardEntry } from "@/lib/demo-data";
import { getCountryByCode } from "@/lib/countries";
import { createClient } from "@/lib/supabase/client";
import { rankLeaderboard, type LeaderboardTimeframe } from "@/lib/leaderboard";
import { usePassports } from "@/lib/passport-store";

type Scope = "Following" | "Country" | "Global";

export default function LeaderboardsClient() {
  const { allProfiles, activeUsername, accountEnabled, getPassport } = usePassports();
  const [scope, setScope] = useState<Scope>("Following");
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
  const friend = entries.find((e) => e.username !== you && getPassport(e.username));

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
          A little inspiration for the next place on your list. Public profiles, here by choice.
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
                <span className="text-[11px] text-[var(--ink-soft)]">
                  <CountryFlag code={entry.homeCountryCode} /> {getCountryByCode(entry.homeCountryCode)?.name ?? entry.homeCountryCode} · {entry.className}
                </span>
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
        {accountEnabled ? "Public, opted-in passports. Top 50 and your position." : "Demo leaderboard."} Scores use self-reported travel plus reviewed ink bonuses.
        <br />
        Real leaderboards are opt-in; country ranking uses the home country you choose.
      </p>

      <div className="mt-8 flex justify-center">
        <Link prefetch={false} href={you && friend ? `/@${you}/vs/@${friend.username}` : "/@demo/vs/@maya"}
          className="inline-flex items-center gap-2 rounded-full border border-[var(--ink)] px-6 py-3.5 text-sm font-semibold text-[var(--ink)] transition hover:bg-[var(--ink)] hover:text-[var(--paper)]"
        >
          Compare with a friend
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </main>
  );
}
