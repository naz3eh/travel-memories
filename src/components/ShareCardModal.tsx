"use client";

import React, { useState } from "react";
import { Check, Copy, Download, ExternalLink, X } from "lucide-react";
import { getCountryByCode } from "@/lib/countries";
import type { Profile, ScoreBreakdown } from "@/lib/types";

interface ShareCardModalProps {
  profile: Profile;
  score: ScoreBreakdown;
  realStampsCount?: number;
  onClose: () => void;
}

type ShareAspect = "16:9" | "1:1" | "9:16";

function estimatePercentiles(total: number): { homePct: number; worldPct: number } {
  if (total >= 4000) return { homePct: 1, worldPct: 1 };
  if (total >= 1500) return { homePct: 2, worldPct: 5 };
  if (total >= 1000) return { homePct: 4, worldPct: 9 };
  if (total >= 500) return { homePct: 11, worldPct: 19 };
  if (total >= 200) return { homePct: 24, worldPct: 36 };
  return { homePct: 48, worldPct: 62 };
}

export function ShareCardModal({
  profile,
  score,
  realStampsCount,
  onClose,
}: ShareCardModalProps) {
  const [aspect, setAspect] = useState<ShareAspect>("16:9");
  const [copied, setCopied] = useState(false);

  const stampTotal = realStampsCount ?? score.stampedCountriesCount;
  const firstName = (profile.displayName || profile.username).split(/\s+/)[0];
  const homeCountry = getCountryByCode(profile.homeCountryCode);
  const homeName = homeCountry?.name || "India";
  const { homePct, worldPct } = estimatePercentiles(score.total);
  const isDemo = profile.username === "demo" || profile.username === "maya";
  const percentileText =
    score.visitedCount > 0
      ? `Top ${homePct}% in ${homeName} · Top ${worldPct}% worldwide`
      : "First stamp ready · 0% of the world";

  const sharePath = `/@${profile.username}`;
  const formatParam = aspect === "9:16" ? "story" : aspect === "1:1" ? "square" : "og";
  const ogParams = new URLSearchParams({
    username: profile.username,
    format: formatParam,
    name: profile.displayName,
    tier: score.tier,
    class: score.travellerClass.name,
    classId: score.travellerClass.id,
    tagline: score.travellerClass.oneLiner,
    countries: String(score.visitedCount),
    continents: String(score.continentsCount),
    stamps: String(stampTotal),
    points: String(score.total),
    home: homeName,
    homePct: String(homePct),
    worldPct: String(worldPct),
  });
  const ogUrl = `/api/og?${ogParams.toString()}`;

  const copyLink = async () => {
    const fullUrl =
      typeof window !== "undefined" ? `${window.location.origin}${sharePath}` : sharePath;
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const isWide = aspect === "16:9";
  const isStory = aspect === "9:16";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#202D48]/65 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Share passport card"
    >
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-[var(--line)] bg-[var(--paper)] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-mono-code text-[11px] uppercase tracking-[0.14em] text-[var(--coral)]">
              SHARE YOUR PASSPORT
            </p>
            <h3 className="font-display text-2xl text-[var(--ink)]">
              {profile.displayName} · @{profile.username}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share modal"
            className="rounded-full border border-[var(--line)] p-2 text-[var(--ink)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Aspect Toggle: 16:9, 1:1, 9:16 */}
        <div className="mt-4 inline-flex flex-wrap rounded-full border border-[var(--line)] bg-[var(--paper-warm)] p-1">
          {(
            [
              ["16:9", "16:9 Feed / OG"],
              ["1:1", "1:1 Square"],
              ["9:16", "9:16 Story"],
            ] as [ShareAspect, string][]
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setAspect(val)}
              className={`font-mono-code rounded-full px-3.5 py-1.5 text-[11px] uppercase tracking-[0.1em] ${
                aspect === val ? "bg-[var(--ink)] text-[var(--paper)]" : "text-[var(--ink-soft)]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* V3 Paper Share Card Preview */}
        <div className="mt-5 flex justify-center rounded-2xl bg-[#EDE7DE] p-3 sm:p-6">
          <div
            className={`relative flex flex-col justify-between gap-4 overflow-hidden rounded-2xl border border-[#E9DAC4] bg-[#FCF5E8] p-4 text-[#202D48] shadow-lg sm:gap-2 sm:p-7 ${
              isWide
                ? "w-full sm:aspect-[16/9]"
                : isStory
                  ? "w-full max-w-[18rem] sm:aspect-[9/16]"
                  : "w-full max-w-md sm:aspect-square"
            }`}
          >
            {/* Faded stamp scatter watermarks */}
            <div className="pointer-events-none absolute inset-0 overflow-hidden opacity-[0.09]" aria-hidden="true">
              <img
                src="/assets/stamps/01-japan.svg"
                alt=""
                className="absolute left-8 top-10 h-28 w-28 -rotate-12 object-contain"
              />
              <img
                src="/assets/stamps/02-portugal.svg"
                alt=""
                className="absolute right-8 top-12 h-28 w-28 rotate-12 object-contain"
              />
              <img
                src="/assets/stamps/03-nepal.svg"
                alt=""
                className="absolute bottom-14 left-1/3 h-24 w-24 rotate-6 object-contain"
              />
            </div>

            {/* Top bar */}
            <div className="relative flex items-center justify-between">
              <span className="wordmark text-base text-[#202D48] sm:text-lg">Travel Memories</span>
              <span className="font-mono-code text-[10px] uppercase tracking-[0.14em] text-[#52607A]">
                {firstName.toUpperCase()} / {String(score.visitedCount).padStart(3, "0")}
              </span>
            </div>

            {/* Identity + Mascot */}
            <div
              className={`relative flex items-center justify-between gap-4 ${
                isStory ? "flex-col text-center" : "flex-row"
              }`}
            >
              <div className={isStory ? "text-center" : "text-left"}>
                <p className="font-mono-code text-[9.5px] uppercase tracking-[0.15em] text-[#BD503E]">
                  {firstName.toUpperCase()}&apos;S TRAVELLER CLASS
                </p>
                <p className={`font-display font-bold leading-[0.98] tracking-tight text-[#202D48] ${isWide ? "mt-1.5 text-3xl sm:text-4xl" : "mt-1.5 text-3xl"}`}>
                  {score.travellerClass.name}
                </p>
                <p className="mt-1.5 text-xs font-medium text-[#43516C]">
                  {score.travellerClass.oneLiner}
                </p>
              </div>
              <img
                src={score.travellerClass.mascotAsset}
                alt={score.travellerClass.name}
                className={isWide ? "h-24 w-24 shrink-0 sm:h-28 sm:w-28" : "h-24 w-24 shrink-0"}
              />
            </div>

            {/* Prominent Percentile Row */}
            <p
              className={`relative font-bold tracking-tight text-[#202D48] ${
                isWide ? "text-base sm:text-lg" : "text-center text-sm"
              }`}
            >
              {percentileText}
            </p>

            {/* Score + 3 Stats */}
            <div
              className={`relative flex items-center justify-between gap-4 border-t border-[#B8A389]/40 pt-3 ${
                isWide ? "flex-row" : "flex-col"
              }`}
            >
              <div className="flex items-center gap-3">
                <strong className="text-3xl font-bold leading-none tracking-tight text-[#202D48] sm:text-4xl">
                  {score.total.toLocaleString("en-US")}
                </strong>
                <div>
                  <span className="font-mono-code block text-[8.5px] uppercase tracking-[0.14em] text-[#5C6981]">
                    TRAVELLER SCORE
                  </span>
                  <span className="block text-xs font-semibold text-[#202D48]">
                    {score.tier} class
                  </span>
                </div>
              </div>

              <div className={`flex gap-5 ${isWide ? "" : "w-full justify-around"}`}>
                <div className={isWide ? "text-left" : "text-center"}>
                  <p className="text-lg font-bold leading-none text-[#202D48]">{score.visitedCount}</p>
                  <p className="mt-0.5 text-[10px] font-medium text-[#5C6981]">countries</p>
                </div>
                <div className={isWide ? "text-left" : "text-center"}>
                  <p className="text-lg font-bold leading-none text-[#202D48]">{score.continentsCount}</p>
                  <p className="mt-0.5 text-[10px] font-medium text-[#5C6981]">continents</p>
                </div>
                <div className={isWide ? "text-left" : "text-center"}>
                  <p className="text-lg font-bold leading-none text-[#202D48]">
                    {stampTotal}
                  </p>
                  <p className="mt-0.5 text-[10px] font-medium text-[#5C6981]">real stamps</p>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="relative flex items-center justify-between pt-2 text-[10px]">
              <span className="font-bold text-[#202D48]">travelmemories.com/@{profile.username}</span>
              <span className="font-mono-code uppercase tracking-[0.12em] text-[#7C8699]">
                {isDemo
                  ? "DEMO RESULT"
                  : score.visitedCount > 0
                    ? "EST. RANKING"
                    : "TRAVEL PASSPORT"}
              </span>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="mt-6 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={copyLink}
            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--coral)] px-5 py-2.5 text-xs font-semibold text-[#FCF8F2] hover:bg-[var(--coral-deep)]"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? "Copied link" : "Copy profile link"}
          </button>
          <a
            href={ogUrl}
            download={`travel-memories-${profile.username}-${formatParam}.png`}
            className="font-mono-code inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--paper)] px-4 py-2.5 text-[11px] uppercase tracking-[0.1em] text-[var(--ink)] hover:border-[var(--ink)]"
          >
            <Download className="h-3.5 w-3.5" /> Download PNG
          </a>
          <a
            href={ogUrl}
            target="_blank"
            rel="noreferrer"
            className="font-mono-code inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--paper-warm)] px-4 py-2.5 text-[11px] uppercase tracking-[0.1em] text-[var(--ink-soft)] hover:text-[var(--ink)]"
          >
            <ExternalLink className="h-3.5 w-3.5" /> Open OG image
          </a>
        </div>
      </div>
    </div>
  );
}
