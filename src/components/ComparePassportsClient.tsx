"use client";

import React, { useMemo } from "react";
import { CountryFlag } from "@/components/CountryFlag";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { usePassports } from "@/lib/passport-store";
import { calculateTravellerScore } from "@/lib/scoring";
import { getCountryByCode } from "@/lib/countries";
import type { ScoreBreakdown, TravellerPassportData } from "@/lib/types";

export default function ComparePassportsClient() {
  const params = useParams<{ left: string; right: string }>();
  const { getPassport, activeUsername } = usePassports();

  const leftHandle = decodeURIComponent(params.left || "demo").replace(/^@/, "");
  const rightHandle = decodeURIComponent(params.right || "maya").replace(/^@/, "");

  const leftRaw = getPassport(leftHandle);
  const rightRaw = getPassport(rightHandle);

  const leftBlocked =
    leftRaw?.profile.visibility === "private" && activeUsername !== leftRaw.profile.username;
  const rightBlocked =
    rightRaw?.profile.visibility === "private" && activeUsername !== rightRaw.profile.username;

  const leftData = leftBlocked ? null : leftRaw;
  const rightData = rightBlocked ? null : rightRaw;

  const comparison = useMemo(() => {
    if (!leftData || !rightData) return null;
    const leftScore = calculateTravellerScore(leftData);
    const rightScore = calculateTravellerScore(rightData);

    const leftSet = new Set(
      leftData.visitedCountries.filter((c) => c.status !== "transit").map((c) => c.countryCode.toUpperCase()),
    );
    const rightSet = new Set(
      rightData.visitedCountries.filter((c) => c.status !== "transit").map((c) => c.countryCode.toUpperCase()),
    );

    const shared = Array.from(leftSet).filter((c) => rightSet.has(c));
    const onlyLeft = Array.from(leftSet).filter((c) => !rightSet.has(c));
    const onlyRight = Array.from(rightSet).filter((c) => !leftSet.has(c));

    return { leftScore, rightScore, shared, onlyLeft, onlyRight };
  }, [leftData, rightData]);

  if (!leftData || !rightData || !comparison) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-20 text-center">
        <h1 className="font-display text-3xl text-[var(--ink)]">
          {leftBlocked || rightBlocked
            ? "One of these passports is private"
            : "Couldn't load both passports"}
        </h1>
        <p className="mt-2 text-sm text-[var(--ink-soft)]">
          Try comparing <Link prefetch={false} href="/@demo/vs/@maya" className="underline">@demo vs @maya</Link>.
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
          TRAVELMEMORIES.COM/@{leftData.profile.username}/VS/@{rightData.profile.username}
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
        <Person data={leftData} score={leftScore} />
        <span
          className="font-display mt-16 text-[27px] text-[var(--coral)] sm:mt-0 sm:text-[52px]"
          aria-hidden="true"
        >
          &amp;
        </span>
        <Person data={rightData} score={rightScore} />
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
        <Link prefetch={false} href="/onboarding"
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
}: {
  data: TravellerPassportData;
  score: ScoreBreakdown;
}) {
  const home = getCountryByCode(data.profile.homeCountryCode);
  const first = data.profile.displayName.split(/\s+/)[0] || data.profile.username;
  return (
    <article className="flex min-w-0 flex-col items-center gap-2.5 sm:gap-3">
      <img
        src={score.travellerClass.mascotAsset}
        alt={score.travellerClass.name}
        className="h-[135px] w-[135px] object-contain sm:h-[230px] sm:w-[230px]"
      />
      <p className="font-mono-code text-[7px] uppercase tracking-[0.14em] text-[var(--coral)] sm:text-xs">
        <CountryFlag code={home?.code} /> {first} ·{" "}
        <Link prefetch={false} href={`/@${data.profile.username}`} className="hover:underline">
          @{data.profile.username}
        </Link>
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
