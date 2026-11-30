"use client";

import React, { useState } from "react";
import { Check, Copy, Download, ExternalLink, X } from "lucide-react";
import type { Profile, ScoreBreakdown } from "@/lib/types";

interface ShareCardModalProps {
  profile: Profile;
  score: ScoreBreakdown;
  onClose: () => void;
}

export function ShareCardModal({ profile, score, onClose }: ShareCardModalProps) {
  const [aspect, setAspect] = useState<"16:9" | "9:16">("16:9");
  const [copied, setCopied] = useState(false);

  const sharePath = `/@${profile.username}`;
  const ogParams = new URLSearchParams({
    username: profile.username,
    format: aspect === "9:16" ? "story" : "og",
    name: profile.displayName,
    tier: score.tier,
    class: score.travellerClass.name,
    countries: String(score.visitedCount),
    stamps: String(score.stampedCountriesCount),
    points: String(score.total),
    world: String(score.worldPercent),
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

        {/* Aspect Toggle */}
        <div className="mt-4 inline-flex rounded-full border border-[var(--line)] bg-[var(--paper-warm)] p-1">
          <button
            type="button"
            onClick={() => setAspect("16:9")}
            className={`font-mono-code rounded-full px-3.5 py-1.5 text-[11px] uppercase tracking-[0.1em] ${
              aspect === "16:9" ? "bg-[var(--ink)] text-[var(--paper)]" : "text-[var(--ink-soft)]"
            }`}
          >
            16:9 Feed / OG
          </button>
          <button
            type="button"
            onClick={() => setAspect("9:16")}
            className={`font-mono-code rounded-full px-3.5 py-1.5 text-[11px] uppercase tracking-[0.1em] ${
              aspect === "9:16" ? "bg-[var(--ink)] text-[var(--paper)]" : "text-[var(--ink-soft)]"
            }`}
          >
            9:16 Story
          </button>
        </div>

        {/* Live Share Card Preview (uses approved Fraunces italic wordmark) */}
        <div className="mt-5 flex justify-center">
          <div
            className={`relative flex flex-col justify-between overflow-hidden rounded-3xl border border-[#F3C9AD]/35 bg-[#202D48] p-6 text-[#FCF8F2] shadow-xl ${
              aspect === "16:9" ? "aspect-[16/9] w-full" : "aspect-[9/16] w-72"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="wordmark text-xl text-[#FCF8F2]">Travel Memories</span>
              <span className="font-mono-code rounded-full bg-[#BD503E] px-2.5 py-1 text-[10px] uppercase tracking-[0.1em]">
                {score.tier}
              </span>
            </div>

            <div className="flex items-center gap-4">
              <img
                src={score.travellerClass.mascotAsset}
                alt={score.travellerClass.name}
                className="h-16 w-16 shrink-0 rounded-2xl bg-[#FCF8F2]/10 p-2"
              />
              <div>
                <p className="font-mono-code text-[10.5px] uppercase tracking-[0.14em] text-[#F3C9AD]">
                  {score.travellerClass.name}
                </p>
                <p className="font-display text-2xl leading-tight">{profile.displayName}</p>
                <p className="font-mono-code text-xs text-[#DCEAF2]">
                  {score.visitedCount} countries · {score.stampedCountriesCount} ink countries · {score.total} pts
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-[#FCF8F2]/15 pt-3">
              <span className="font-mono-code text-[10.5px] uppercase tracking-[0.12em] text-[#F3C9AD]">
                travelmemories.com/@{profile.username}
              </span>
              <span className="font-mono-code text-[10px] uppercase text-[#FCF8F2]/70">
                {score.worldPercent}% of world
              </span>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="mt-5 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={copyLink}
            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--coral)] px-5 py-2.5 text-xs font-semibold text-[#FCF8F2] hover:bg-[var(--coral-deep)]"
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? "Copied link" : "Copy profile link"}
          </button>

          <a
            href={ogUrl}
            download={`${profile.username}-${aspect === "9:16" ? "story" : "og"}.png`}
            className="font-mono-code inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--paper-warm)] px-4 py-2.5 text-[11px] uppercase tracking-[0.1em] text-[var(--ink)]"
          >
            <Download className="h-3.5 w-3.5" /> Download PNG
          </a>

          <a
            href={ogUrl}
            target="_blank"
            rel="noreferrer"
            className="font-mono-code inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] px-4 py-2.5 text-[11px] uppercase tracking-[0.1em] text-[var(--ink-soft)]"
          >
            <ExternalLink className="h-3.5 w-3.5" /> Open OG image
          </a>
        </div>
      </div>
    </div>
  );
}
