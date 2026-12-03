"use client";

import React, { useEffect, useMemo, useState } from "react";
import { CountryFlag } from "@/components/CountryFlag";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { usePassports } from "@/lib/passport-store";
import { calculateTravellerScore } from "@/lib/scoring";
import { getCountryByCode } from "@/lib/countries";
import type { TravellerPassportData } from "@/lib/types";
import type { ComparePassport } from "@/lib/public-compare";
import { signInHref } from "@/lib/auth-routing";
import { Skeleton } from "@/components/ui/skeleton";
import { SITE_HOST } from "@/lib/site";
import { PassportAvatar } from "@/components/PassportAvatar";

type CompareLoadState = {
  username: string;
  status: "idle" | "loading" | "ready" | "error";
  data?: ComparePassport;
};

export default function ComparePassportsClient() {
  const params = useParams<{ left: string; right: string }>();
  const { allProfiles, activeUsername } = usePassports();

  const leftHandle = decodeURIComponent(params.left || "").replace(/^@/, "");
  const rightHandle = decodeURIComponent(params.right || "").replace(/^@/, "");

  const leftKey = leftHandle.toLowerCase();
  const rightKey = rightHandle.toLowerCase();
  const leftRaw = Object.hasOwn(allProfiles, leftKey) ? allProfiles[leftKey] : null;
  const rightRaw = Object.hasOwn(allProfiles, rightKey) ? allProfiles[rightKey] : null;

  const leftBlocked =
    leftRaw?.profile.visibility === "private" && activeUsername !== leftRaw.profile.username;
  const rightBlocked =
    rightRaw?.profile.visibility === "private" && activeUsername !== rightRaw.profile.username;

  const leftRemote = usePublicComparePassport(leftHandle, !leftRaw && !leftBlocked);
  const rightRemote = usePublicComparePassport(rightHandle, !rightRaw && !rightBlocked);
  const leftData = leftBlocked ? null : leftRaw ? localComparePassport(leftRaw) : leftRemote.data ?? null;
  const rightData = rightBlocked ? null : rightRaw ? localComparePassport(rightRaw) : rightRemote.data ?? null;
  const loading = (!leftRaw && !leftBlocked && leftRemote.status === "loading") ||
    (!rightRaw && !rightBlocked && rightRemote.status === "loading");

  const comparison = useMemo(() => {
    if (!leftData || !rightData) return null;
    const leftScore = leftData.score;
    const rightScore = rightData.score;
    const leftSet = new Set(leftData.visitedCountryCodes);
    const rightSet = new Set(rightData.visitedCountryCodes);

    const shared = Array.from(leftSet).filter((c) => rightSet.has(c));
    const onlyLeft = Array.from(leftSet).filter((c) => !rightSet.has(c));
    const onlyRight = Array.from(rightSet).filter((c) => !leftSet.has(c));

    return { leftScore, rightScore, shared, onlyLeft, onlyRight };
  }, [leftData, rightData]);

  if (loading) {
    return (
      <main className="mx-auto max-w-5xl px-4 pb-16 pt-10 sm:px-6" aria-busy="true">
        <p role="status" className="sr-only">Loading public passports for comparison…</p>
        <div aria-hidden="true" className="grid gap-8 sm:grid-cols-2">
          <Skeleton className="h-40 rounded-3xl" />
          <Skeleton className="h-40 rounded-3xl" />
        </div>
        <Skeleton aria-hidden="true" className="mx-auto mt-9 h-72 max-w-[900px] rounded-3xl sm:mt-14" />
      </main>
    );
  }

  if (!leftData || !rightData || !comparison) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-20 text-center">
        <h1 className="font-display text-3xl text-[var(--ink)]">
          {leftBlocked || rightBlocked
            ? "One of these passports is private"
            : "Couldn't load both passports"}
        </h1>
        <p className="mt-2 text-sm text-[var(--ink-soft)]">
          <Link prefetch={false} href="/compare" className="underline">Search for another public passport</Link>.
        </p>
      </main>
    );
  }

  const { leftScore, rightScore, shared, onlyLeft, onlyRight } = comparison;
  const firstName = (d: typeof leftData) => d.profile.displayName.split(/\s+/)[0] || d.profile.username;
  const leftName = firstName(leftData);
  const rightName = firstName(rightData);
  const km = (n: number) => Math.round(n).toLocaleString("en-US");
  const rows: [string, string, string][] = [
    [String(leftScore.visitedCount), "Countries", String(rightScore.visitedCount)],
    [String(leftScore.continentsCount), "Continents", String(rightScore.continentsCount)],
    [String(leftScore.stampedCountriesCount), "Stamped countries", String(rightScore.stampedCountriesCount)],
    [km(leftScore.totalFlightKm), "Kilometres flown", km(rightScore.totalFlightKm)],
  ];
  const names = (codes: string[]) =>
    codes.map((code) => getCountryByCode(code)?.name ?? code).join(" · ") || "Nothing yet";

  return (
    <main className="mx-auto max-w-5xl px-4 pb-16 pt-10 sm:px-6">
      <div className="mb-10 flex max-w-[880px] flex-col gap-5">
        <p className="font-mono-code break-all text-xs uppercase tracking-[0.14em] text-[var(--coral)]">
          {SITE_HOST}/@{leftData.profile.username}/VS/@{rightData.profile.username}
        </p>
        <h1 className="font-display text-4xl leading-tight text-[var(--ink)] sm:text-5xl">
          Different paths. Same curiosity.
        </h1>
        <p className="max-w-[650px] text-[var(--ink-soft)]">
          A side-by-side of two collections, not a verdict on who travels better.
        </p>
      </div>

      <section
        className="grid grid-cols-[1fr_20px_1fr] items-start gap-1 text-center sm:grid-cols-[1fr_70px_1fr] sm:items-center sm:gap-5"
        data-testid="compare-people"
      >
        <Person data={leftData} score={leftScore} hasLocalPassport={Boolean(leftRaw)} />
        <span
          className="font-display mt-16 text-[27px] text-[var(--coral)] sm:mt-0 sm:text-[52px]"
          aria-hidden="true"
        >
          &amp;
        </span>
        <Person data={rightData} score={rightScore} hasLocalPassport={Boolean(rightRaw)} />
      </section>

      <section className="mx-auto mb-9 mt-9 max-w-[900px] sm:mt-14" data-testid="compare-table">
        <div className="font-mono-code grid grid-cols-3 gap-2.5 rounded-t-md bg-[var(--paper-warm)] px-0.5 py-4 text-center text-[9px] uppercase text-[var(--ink)] sm:gap-5 sm:px-2.5 sm:text-[11px]">
          <span>{leftName}</span>
          <span className="text-[9px]">The story so far</span>
          <span>{rightName}</span>
        </div>
        {rows.map(([l, label, r]) => (
          <div
            key={label}
            className="lining-tabular grid grid-cols-3 gap-2.5 border-b border-[var(--rule)] px-0.5 py-4 text-center text-[13px] text-[var(--ink)] sm:gap-5 sm:px-2.5 sm:text-[15px]"
          >
            <span>{l}</span>
            <span className="text-[9px] text-[var(--ink-soft)] sm:text-[11px]">{label}</span>
            <span>{r}</span>
          </div>
        ))}
        <div
          className="lining-tabular flex flex-col items-center gap-1 border-b border-[var(--rule)] px-0.5 py-4 text-center text-[13px] text-[var(--ink)] sm:px-2.5 sm:text-[15px]"
          data-testid="compare-shared"
        >
          <span>{shared.length}</span>
          <span className="text-[9px] text-[var(--ink-soft)] sm:text-[11px]">Places in common</span>
        </div>
      </section>

      <section className="mb-10 grid gap-8 text-center sm:grid-cols-2">
        <div>
          <h3 className="font-display mb-3 text-lg text-[var(--ink)]">Only in {leftName}’s collection</h3>
          <p className="text-xs text-[var(--ink-soft)]">{names(onlyLeft)}</p>
        </div>
        <div>
          <h3 className="font-display mb-3 text-lg text-[var(--ink)]">Only in {rightName}’s collection</h3>
          <p className="text-xs text-[var(--ink-soft)]">{names(onlyRight)}</p>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-center gap-3">
        <Link prefetch={false} href={signInHref(`/@${leftHandle}/vs/@${rightHandle}`)}
          className="inline-flex items-center gap-2 rounded-full bg-[var(--coral)] px-6 py-3.5 text-sm font-semibold text-[#FCF8F2] shadow-sm transition hover:opacity-90"
        >
          Add yourself to the comparison
          <ArrowRight className="h-4 w-4" />
        </Link>
        <Link prefetch={false} href="/leaderboards"
          className="inline-flex items-center gap-2 rounded-full border border-[var(--ink)] px-6 py-3.5 text-sm font-semibold text-[var(--ink)] transition hover:bg-[var(--ink)] hover:text-white"
        >
          See your circle
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </main>
  );
}

function Person({
  data,
  score,
  hasLocalPassport,
}: {
  data: ComparePassport;
  score: ComparePassport["score"];
  hasLocalPassport: boolean;
}) {
  const home = getCountryByCode(data.profile.homeCountryCode);
  const first = data.profile.displayName.split(/\s+/)[0] || data.profile.username;
  return (
    <article className="flex min-w-0 flex-col items-center gap-2.5 sm:gap-3">
      <PassportAvatar avatarUrl={data.profile.avatarUrl} mascotAsset={score.travellerClass.mascotAsset}
        mascotAlt={score.travellerClass.name} size={230}
        className="h-[135px] w-[135px] sm:h-[230px] sm:w-[230px]" photoClassName="rounded-full" />
      <p className="font-mono-code text-[7px] uppercase tracking-[0.14em] text-[var(--coral)] sm:text-xs">
        <CountryFlag code={home?.code} /> {first} ·{" "}
        {hasLocalPassport ? (
          <Link prefetch={false} href={`/@${data.profile.username}`} className="hover:underline">
            @{data.profile.username}
          </Link>
        ) : <span>@{data.profile.username}</span>}
      </p>
      <h2 className="font-display min-h-[58px] text-[26px] leading-tight text-[var(--ink)] sm:min-h-[1.2em] sm:text-[35px]">
        {score.travellerClass.name}
      </h2>
      <p className="min-h-[30px] text-[9px] text-[var(--ink-soft)] sm:min-h-0 sm:text-xs">
        {score.travellerClass.oneLiner}
      </p>
      <strong className="lining-tabular text-[40px] font-semibold leading-none tracking-[-0.04em] text-[var(--ink)] sm:text-[58px]">
        {score.total.toLocaleString("en-US")}
      </strong>
      <span className="text-[9px] text-[var(--ink-soft)] sm:text-xs">{score.tier} class</span>
    </article>
  );
}

function localComparePassport(data: TravellerPassportData): ComparePassport {
  const score = calculateTravellerScore(data);
  return {
    profile: {
      username: data.profile.username,
      displayName: data.profile.displayName,
      homeCountryCode: data.profile.homeCountryCode,
      avatarUrl: data.profile.avatarUrl,
    },
    score: {
      travellerClass: score.travellerClass,
      tier: score.tier,
      total: score.total,
      visitedCount: score.visitedCount,
      continentsCount: score.continentsCount,
      stampedCountriesCount: score.stampedCountriesCount,
      totalFlightKm: score.totalFlightKm,
    },
    visitedCountryCodes: [...new Set(data.visitedCountries
      .filter((country) => country.status !== "transit")
      .map((country) => country.countryCode.toUpperCase()))],
  };
}

function usePublicComparePassport(username: string, shouldLoad: boolean): CompareLoadState {
  const [state, setState] = useState<CompareLoadState>({ username: "", status: "idle" });

  useEffect(() => {
    if (!shouldLoad) {
      setState({ username, status: "idle" });
      return;
    }
    let active = true;
    setState({ username, status: "loading" });
    void fetch(`/api/compare/passport?username=${encodeURIComponent(username)}`, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Passport unavailable.");
        return await response.json() as ComparePassport;
      })
      .then((data) => {
        if (active) setState({ username, status: "ready", data });
      })
      .catch(() => {
        if (active) setState({ username, status: "error" });
      });
    return () => { active = false; };
  }, [username, shouldLoad]);

  return state.username === username ? state : { username, status: shouldLoad ? "loading" : "idle" };
}
