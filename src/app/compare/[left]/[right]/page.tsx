"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeftRight } from "lucide-react";
import { usePassports } from "@/lib/passport-store";
import { calculateTravellerScore } from "@/lib/scoring";
import { getCountryByCode } from "@/lib/countries";

export default function ComparePassportsPage() {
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
          Try comparing <Link href="/@demo/vs/@maya" className="underline">@demo vs @maya</Link>.
        </p>
      </main>
    );
  }

  const { leftScore, rightScore, shared, onlyLeft, onlyRight } = comparison;

  return (
    <main className="mx-auto max-w-5xl px-4 pb-16 pt-10 sm:px-6">
      <div className="text-center">
        <p className="font-mono-code inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.14em] text-[var(--coral)]">
          <ArrowLeftRight className="h-3.5 w-3.5" /> PASSPORT COMPARISON
        </p>
        <h1 className="font-display mt-2 text-4xl text-[var(--ink)] sm:text-5xl">
          @{leftData.profile.username} <span className="italic text-[var(--coral)]">and</span> @
          {rightData.profile.username}
        </h1>
        <p className="mt-2 text-sm text-[var(--ink-soft)]">
          Two travel stories side by side — {shared.length} countries in common,{" "}
          {onlyLeft.length + onlyRight.length} new places to trade tips on.
        </p>
      </div>

      {/* Side-by-side summary cards */}
      <section className="mt-8 grid gap-5 md:grid-cols-2">
        {[
          { data: leftData, score: leftScore },
          { data: rightData, score: rightScore },
        ].map(({ data, score }) => (
          <div
            key={data.profile.username}
            className="rounded-3xl border border-[var(--line)] bg-[var(--paper)] p-6 shadow-sm"
          >
            <div className="flex items-center gap-4">
              <img
                src={score.travellerClass.mascotAsset}
                alt={score.travellerClass.name}
                className="h-16 w-16 rounded-2xl border border-[var(--line)] bg-[var(--paper-warm)] p-2"
              />
              <div>
                <Link
                  href={`/@${data.profile.username}`}
                  className="font-display text-2xl text-[var(--ink)] hover:underline"
                >
                  {data.profile.displayName}
                </Link>
                <p className="font-mono-code text-xs uppercase tracking-[0.1em] text-[var(--coral)]">
                  {score.travellerClass.name} · {score.tier}
                </p>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-3 border-t border-dashed border-[var(--line)] pt-4 text-center">
              <div>
                <p className="font-display text-2xl text-[var(--ink)]">{score.total}</p>
                <p className="font-mono-code text-[10px] uppercase text-[var(--ink-soft)]">Score</p>
              </div>
              <div>
                <p className="font-display text-2xl text-[var(--ink)]">{score.visitedCount}</p>
                <p className="font-mono-code text-[10px] uppercase text-[var(--ink-soft)]">Countries</p>
              </div>
              <div>
                <p className="font-display text-2xl text-[var(--ink)]">{score.stampedCountriesCount}</p>
                <p className="font-mono-code text-[10px] uppercase text-[var(--ink-soft)]">Real Ink</p>
              </div>
            </div>
          </div>
        ))}
      </section>

      {/* Country Overlap Breakdown */}
      <section className="mt-8 grid gap-5 md:grid-cols-3">
        <CountryBucket title={`Shared (${shared.length})`} codes={shared} accent />
        <CountryBucket
          title={`Only @${leftData.profile.username} (${onlyLeft.length})`}
          codes={onlyLeft}
        />
        <CountryBucket
          title={`Only @${rightData.profile.username} (${onlyRight.length})`}
          codes={onlyRight}
        />
      </section>
    </main>
  );
}

function CountryBucket({
  title,
  codes,
  accent = false,
}: {
  title: string;
  codes: string[];
  accent?: boolean;
}) {
  return (
    <div
      className={`rounded-3xl border p-5 ${
        accent
          ? "border-[var(--coral)]/45 bg-[var(--coral)]/8"
          : "border-[var(--line)] bg-[var(--paper)]"
      }`}
    >
      <p className="font-mono-code text-xs uppercase tracking-[0.12em] text-[var(--ink)]">{title}</p>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {codes.length === 0 ? (
          <span className="text-xs text-[var(--ink-soft)]">None yet</span>
        ) : (
          codes.map((code) => {
            const c = getCountryByCode(code);
            return (
              <span
                key={code}
                className="rounded-full border border-[var(--line)] bg-[var(--paper)] px-2.5 py-1 text-xs text-[var(--ink)]"
              >
                {c ? `${c.flag} ${c.name}` : code}
              </span>
            );
          })
        )}
      </div>
    </div>
  );
}
