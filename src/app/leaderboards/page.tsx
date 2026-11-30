"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { DEMO_LEADERBOARD } from "@/lib/demo-data";
import { usePassports } from "@/lib/passport-store";

type Scope = "Global" | "India" | "Following";
type Timeframe = "all" | "year";

export default function LeaderboardsPage() {
  const { allProfiles } = usePassports();
  const [scope, setScope] = useState<Scope>("Global");
  const [timeframe, setTimeframe] = useState<Timeframe>("all");

  const entries = useMemo(() => {
    const list = [...DEMO_LEADERBOARD[scope]];
    return list.sort((a, b) =>
      timeframe === "all" ? b.scoreAllTime - a.scoreAllTime : b.scoreThisYear - a.scoreThisYear,
    );
  }, [scope, timeframe]);

  return (
    <main className="mx-auto max-w-5xl px-4 pb-16 pt-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="font-mono-code text-xs uppercase tracking-[0.14em] text-[var(--coral)]">
            OPT-IN LEADERBOARDS
          </p>
          <h1 className="font-display text-4xl text-[var(--ink)]">Collector Rankings</h1>
          <p className="text-sm text-[var(--ink-soft)]">
            Friendly, opt-in boards across all travellers, your home country, or friends you follow.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <div className="inline-flex rounded-full border border-[var(--line)] bg-[var(--paper-warm)] p-1">
            {(["Global", "India", "Following"] as Scope[]).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setScope(item)}
                className={`font-mono-code rounded-full px-3.5 py-1.5 text-[11px] uppercase tracking-[0.1em] ${
                  scope === item ? "bg-[var(--ink)] text-[var(--paper)]" : "text-[var(--ink-soft)]"
                }`}
              >
                {item === "India" ? "Home (IN)" : item}
              </button>
            ))}
          </div>

          <div className="inline-flex rounded-full border border-[var(--line)] bg-[var(--paper-warm)] p-1">
            {(["all", "year"] as Timeframe[]).map((tf) => (
              <button
                key={tf}
                type="button"
                onClick={() => setTimeframe(tf)}
                className={`font-mono-code rounded-full px-3 py-1.5 text-[11px] uppercase tracking-[0.1em] ${
                  timeframe === tf ? "bg-[var(--coral)] text-[#FCF8F2]" : "text-[var(--ink-soft)]"
                }`}
              >
                {tf === "all" ? "All-time" : "This year"}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-8 overflow-x-auto rounded-3xl border border-[var(--line)] bg-[var(--paper)]">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[var(--line)] bg-[var(--paper-warm)]">
            <tr className="font-mono-code text-[11px] uppercase tracking-[0.12em] text-[var(--ink-soft)]">
              <th className="px-4 py-3">#</th>
              <th className="px-4 py-3">Traveller</th>
              <th className="px-4 py-3">Class</th>
              <th className="px-4 py-3">Cabin</th>
              <th className="px-4 py-3 text-right">Countries</th>
              <th className="px-4 py-3 text-right">Score</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--line)]">
            {entries.map((entry, idx) => {
              const displayScore = timeframe === "all" ? entry.scoreAllTime : entry.scoreThisYear;
              return (
                <tr key={entry.username} className="hover:bg-[var(--paper-warm)]/60">
                  <td className="font-mono-code px-4 py-3.5 text-xs text-[var(--ink-soft)]">
                    {String(idx + 1).padStart(2, "0")}
                  </td>
                  <td className="px-4 py-3.5">
                    {allProfiles[entry.username] && allProfiles[entry.username].profile.visibility !== "private" ? (
                      <Link
                        href={`/@${entry.username}`}
                        className="font-semibold text-[var(--ink)] hover:underline"
                      >
                        {entry.flag} {entry.displayName}
                      </Link>
                    ) : (
                      <span className="font-semibold text-[var(--ink)]">
                        {entry.flag} {entry.displayName}
                      </span>
                    )}
                    <p className="font-mono-code text-[11px] text-[var(--ink-soft)]">
                      @{entry.username}
                    </p>
                  </td>
                  <td className="px-4 py-3.5 text-xs text-[var(--ink)]">{entry.className}</td>
                  <td className="px-4 py-3.5">
                    <span className="font-mono-code rounded-full border border-[var(--line)] bg-[var(--paper-warm)] px-2.5 py-1 text-[10.5px] uppercase text-[var(--ink)]">
                      {entry.tier}
                    </span>
                  </td>
                  <td className="font-mono-code px-4 py-3.5 text-right text-xs text-[var(--ink)]">
                    {entry.countries}
                  </td>
                  <td className="font-display px-4 py-3.5 text-right text-lg text-[var(--coral)]">
                    {displayScore.toLocaleString("en-US")}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </main>
  );
}
