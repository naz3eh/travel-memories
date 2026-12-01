"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { DEMO_LEADERBOARD } from "@/lib/demo-data";
import { rankLeaderboard, type LeaderboardTimeframe } from "@/lib/leaderboard";
import { usePassports } from "@/lib/passport-store";

type Scope = "Following" | "India" | "Global";

const SCOPES: { id: Scope; label: string }[] = [
  { id: "Following", label: "Following" },
  { id: "India", label: "🇮🇳 India" },
  { id: "Global", label: "Global" },
];

export default function LeaderboardsPage() {
  const { allProfiles, activeUsername } = usePassports();
  const [scope, setScope] = useState<Scope>("Following");
  const [timeframe, setTimeframe] = useState<LeaderboardTimeframe>("all");

  const entries = useMemo(
    () => rankLeaderboard(DEMO_LEADERBOARD[scope], allProfiles, timeframe, activeUsername),
    [scope, timeframe, allProfiles, activeUsername],
  );
  const you = activeUsername && allProfiles[activeUsername] ? activeUsername : entries.find((e) => e.isCurrentUser)?.username;
  const friend = entries.find((e) => e.username !== you && allProfiles[e.username]);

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
          className="inline-flex max-w-full gap-1 rounded-full border border-[var(--rule)] bg-[var(--paper-warm)] p-1"
          aria-label="Leaderboard scope"
        >
          {SCOPES.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              aria-pressed={scope === id}
              onClick={() => setScope(id)}
              className={segment(scope === id)}
            >
              {label}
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

      <ol className="mb-6 list-none p-0" data-testid="leaderboard-list">
        {entries.map((entry, idx) => {
          const profile = allProfiles[entry.username];
          const linkable = profile && profile.profile.visibility !== "private";
          return (
            <li
              key={entry.username}
              className={`flex items-center gap-4 rounded-xl border-b border-[var(--rule)] px-4 py-5 sm:gap-[22px] sm:px-6 ${
                entry.isCurrentUser ? "leaderboard-current border-transparent bg-[var(--apricot)]" : ""
              }`}
            >
              <span className="font-mono-code w-5 text-xs text-[var(--ink-soft)]">
                {String(idx + 1).padStart(2, "0")}
              </span>
              <img
                src={entry.mascotAsset}
                alt={entry.className}
                className="h-12 w-12 shrink-0 object-contain sm:h-16 sm:w-16"
              />
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <strong className="text-[17px] font-semibold text-[var(--ink)]">
                  {linkable ? (
                    <Link href={`/@${entry.username}`} className="hover:underline">
                      {entry.displayName}
                    </Link>
                  ) : (
                    entry.displayName
                  )}
                  {entry.isCurrentUser && (
                    <span className="ml-1.5 rounded-full bg-[var(--paper)] px-2 py-0.5 text-[10px] text-[var(--ink)]">you</span>
                  )}
                </strong>
                <span className="truncate text-[11px] text-[var(--ink-soft)]">
                  {entry.flag} {entry.className}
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
        Demo leaderboard. Scores use self-reported travel plus reviewed ink bonuses.
        <br />
        Real leaderboards are opt-in; country ranking uses the home country you choose.
      </p>

      <div className="mt-8 flex justify-center">
        <Link
          href={you && friend ? `/@${you}/vs/@${friend.username}` : "/@demo/vs/@maya"}
          className="inline-flex items-center gap-2 rounded-full border border-[var(--ink)] px-6 py-3.5 text-sm font-semibold text-[var(--ink)] transition hover:bg-[var(--ink)] hover:text-[var(--paper)]"
        >
          Compare with a friend
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </main>
  );
}
