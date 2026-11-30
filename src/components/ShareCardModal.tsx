"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, Copy, Download, ExternalLink, X } from "lucide-react";
import { CARD_DIMENSIONS, cardImagePath, cardSharePath, makeCardSnapshot, xShareIntent, type CardFormat } from "@/lib/share-card";
import type { Profile, ScoreBreakdown } from "@/lib/types";

interface ShareCardModalProps {
  profile: Profile;
  score: ScoreBreakdown;
  onClose: () => void;
}

const formats = [
  ["og", "Feed"],
  ["square", "Square"],
  ["story", "Story"],
] as const;

export function ShareCardModal({ profile, score, onClose }: ShareCardModalProps) {
  const [format, setFormat] = useState<CardFormat>("og");
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "manual">("idle");
  const dialogRef = useRef<HTMLDialogElement>(null);
  const card = makeCardSnapshot(profile, score);
  const shareUrl = typeof window === "undefined"
    ? ""
    : new URL(cardSharePath(card), window.location.origin).href;
  const imagePath = cardImagePath(card, format);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("manual");
    }
  };

  return (
    <dialog
      ref={dialogRef}
      onCancel={onClose}
      aria-labelledby="share-card-title"
      className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-3xl border border-[var(--line)] bg-[var(--paper)] p-5 text-[var(--ink)] shadow-2xl backdrop:bg-[#202D48]/65 sm:p-6"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="share-card-title" className="font-display text-2xl">Share Traveller Class</h2>
          <p className="mt-1 text-sm text-[var(--ink-soft)]">
            {profile.visibility === "private"
              ? "Your passport is private. You can still save the image."
              : "Anyone with the link can see this card, not your passport."}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close share modal"
          className="shrink-0 rounded-full border border-[var(--line)] p-3"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-4 inline-flex flex-wrap rounded-full border border-[var(--line)] bg-[var(--paper-warm)] p-1" role="group" aria-label="Image format">
        {formats.map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={format === value}
            onClick={() => setFormat(value)}
            className={`font-mono-code min-h-10 rounded-full px-3.5 text-[11px] uppercase tracking-[0.1em] ${
              format === value ? "bg-[var(--ink)] text-[var(--paper)]" : "text-[var(--ink-soft)]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="mt-4 flex justify-center rounded-2xl bg-[#EDE7DE] p-3 sm:p-5">
        <img
          src={imagePath}
          {...CARD_DIMENSIONS[format]}
          alt={`${card.name}'s Traveller Class card: ${score.travellerClass.name}, ${card.countries} countries`}
          className="max-h-[42dvh] w-auto max-w-full rounded-xl object-contain"
        />
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {profile.visibility !== "private" ? (
          <>
            <a
              href={xShareIntent(shareUrl)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[var(--coral)] px-4 text-xs font-semibold text-[#FCF8F2] hover:bg-[var(--coral-deep)]"
            >
              <ExternalLink className="h-3.5 w-3.5" /> Share on X
            </a>
            <button
              type="button"
              onClick={copyLink}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--line)] px-4 text-xs font-semibold"
            >
              {copyStatus === "copied" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span aria-live="polite">{copyStatus === "copied" ? "Link copied" : "Copy card link"}</span>
            </button>
          </>
        ) : null}
        <a
          href={imagePath}
          download={`travel-memories-${profile.username}-${format}.png`}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--line)] px-4 text-xs font-semibold"
        >
          <Download className="h-3.5 w-3.5" /> Download PNG
        </a>
      </div>
      {copyStatus === "manual" ? (
        <label className="mt-4 block text-sm">
          Copy this card link
          <input
            readOnly
            type="url"
            value={shareUrl}
            onFocus={(event) => event.currentTarget.select()}
            className="mt-1 w-full rounded-xl border border-[var(--line)] p-2"
          />
        </label>
      ) : null}
    </dialog>
  );
}
