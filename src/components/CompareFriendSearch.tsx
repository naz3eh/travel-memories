"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Search } from "lucide-react";
import { CountryFlag } from "@/components/CountryFlag";
import { usePassports } from "@/lib/passport-store";
import type { CompareCandidate } from "@/lib/public-compare";
import { isPassportHandle } from "@/lib/passport-handle";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";

export function CompareFriendSearch({ initialLeftUsername }: { initialLeftUsername?: string | null }) {
  const { allProfiles, activeUsername, accountEnabled } = usePassports();
  const normalizedLeft = initialLeftUsername?.toLowerCase().replace(/^@/, "") ?? "";
  const currentUsername = isPassportHandle(normalizedLeft)
    ? normalizedLeft
    : activeUsername ?? "demo";
  const [query, setQuery] = useState("");
  const [remoteSearch, setRemoteSearch] = useState<{
    query: string;
    status: "loading" | "ready" | "error";
    candidates: CompareCandidate[];
  } | null>(null);
  const searchQuery = query.trim().toLowerCase().replace(/^@/, "");

  const localCandidates = useMemo(() => Object.values(allProfiles)
    .filter(({ profile }) => profile.visibility === "public" && profile.username !== currentUsername)
    .map(({ profile }) => ({
      username: profile.username,
      displayName: profile.displayName,
      homeCountryCode: profile.homeCountryCode,
    })), [allProfiles, currentUsername]);

  useEffect(() => {
    if (!accountEnabled || !isPassportHandle(searchQuery)) return;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => {
      setRemoteSearch({ query: searchQuery, status: "loading", candidates: [] });
      void fetch(`/api/compare/search?q=${encodeURIComponent(searchQuery)}`, { signal: controller.signal })
        .then(async (response) => {
          if (!response.ok) throw new Error("Search unavailable.");
          return await response.json() as CompareCandidate[];
        })
        .then((candidates) => setRemoteSearch({ query: searchQuery, status: "ready", candidates }))
        .catch(() => {
          if (!controller.signal.aborted) setRemoteSearch({ query: searchQuery, status: "error", candidates: [] });
        });
    }, 200);
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [accountEnabled, searchQuery]);

  const localMatches = searchQuery ? localCandidates.filter((candidate) =>
    candidate.username.includes(searchQuery) || candidate.displayName.toLowerCase().includes(searchQuery),
  ) : [];
  const remoteMatches = remoteSearch?.query === searchQuery && remoteSearch.status === "ready"
    ? remoteSearch.candidates
    : [];
  const candidates = [...new Map([...localMatches, ...remoteMatches]
    .filter((candidate) => candidate.username !== currentUsername)
    .map((candidate) => [candidate.username, candidate])).values()];
  const isSearching = remoteSearch?.query === searchQuery && remoteSearch.status === "loading";
  const searchFailed = remoteSearch?.query === searchQuery && remoteSearch.status === "error";

  return (
    <Card asChild className="mt-8 border-[var(--rule)] p-5 shadow-sm sm:p-7"><section>
      <Label htmlFor="compare-friend-search" variant="field" className="inline">
        Search public passports by username
      </Label>
      <div className="mt-2 flex items-center gap-2 rounded-2xl border border-[var(--rule)] bg-[var(--paper-warm)] px-4">
        <Search className="h-4 w-4 shrink-0 text-[var(--ink-soft)]" aria-hidden="true" />
        <Input
          id="compare-friend-search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Try @username"
          autoComplete="off"
          className="min-h-12 rounded-none border-0 bg-transparent p-0 placeholder:text-[var(--ink-soft)]"
        />
      </div>
      <p className="mt-2 text-xs text-[var(--ink-soft)]">Private and unlisted passports are not shown in search.</p>

      {isSearching ? <p role="status" className="mt-5 text-sm text-[var(--ink-soft)]">Searching public passports…</p> : null}
      {searchFailed ? <p role="status" className="mt-5 text-sm text-[var(--ink-soft)]">Public search is temporarily unavailable; local public passports may still appear below.</p> : null}
      {candidates.length > 0 ? (
        <ul className="mt-4 divide-y divide-[var(--rule)]" aria-label="Matching public passports">
          {candidates.map((candidate) => (
            <li key={candidate.username}>
              <Link
                prefetch={false}
                href={`/@${encodeURIComponent(currentUsername)}/vs/@${encodeURIComponent(candidate.username)}`}
                className="flex min-h-14 items-center justify-between gap-3 py-3 text-left hover:text-[var(--coral)]"
              >
                <span className="min-w-0">
                  <strong className="block truncate text-sm text-[var(--ink)]">{candidate.displayName}</strong>
                  <span className="font-mono-code flex items-center gap-1.5 text-[11px] text-[var(--ink-soft)]">
                    @{candidate.username} · <CountryFlag code={candidate.homeCountryCode} /> {candidate.homeCountryCode}
                  </span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      ) : searchQuery.length >= 2 && !isSearching && !searchFailed ? (
        <p role="status" className="mt-5 text-sm text-[var(--ink-soft)]">No matching public passports found.</p>
      ) : searchQuery.length < 2 ? (
        <p role="status" className="mt-5 text-sm text-[var(--ink-soft)]">Enter at least two characters to find a passport.</p>
      ) : null}
    </section></Card>
  );
}
