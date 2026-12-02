"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, Copy, Download, ExternalLink, X } from "lucide-react";
import { CARD_DIMENSIONS, cardImagePath, cardSharePath, cardRevision, getCardClass, makeCardSnapshot, xShareIntent, type CardFormat } from "@/lib/share-card";
import { ensureStoredCard, type StoredCard } from "@/lib/stored-share-cards";
import { isPositiveShareCardStat, shareCardHighlights, shareCardStats } from "@/lib/share-card-highlights";
import type { Profile, ScoreBreakdown } from "@/lib/types";
import { usePassports } from "@/lib/passport-store";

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

function CardPreview({ src, format, alt }: { src: string; format: CardFormat; alt: string }) {
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  const { width, height } = CARD_DIMENSIONS[format];
  const imageUrl = attempt === 0 ? src : `${src}?previewAttempt=${attempt}`;

  return (
    <div className="mt-4 flex justify-center rounded-2xl bg-[#EDE7DE] p-3 sm:p-5">
      <div
        className="relative grid w-full place-items-center overflow-hidden rounded-xl bg-[#FCF5E8]"
        style={{ aspectRatio: `${width} / ${height}`, maxWidth: `${42 * width / height}dvh` }}
      >
        {loadState === "loading" ? <p role="status" className="text-center text-xs text-[#43516C]">Preparing preview…</p> : null}
        {loadState === "error" ? (
          <button
            type="button"
            onClick={() => {
              setLoadState("loading");
              setAttempt((value) => value + 1);
            }}
            className="min-h-11 px-3 text-center text-xs font-semibold text-[#43516C] underline underline-offset-4"
          >
            Preview couldn’t load. Try again
          </button>
        ) : null}
        {loadState !== "error" ? (
          <img
            key={imageUrl}
            src={imageUrl}
            width={width}
            height={height}
            alt={alt}
            aria-hidden={loadState !== "ready"}
            onLoad={() => setLoadState("ready")}
            onError={() => setLoadState("error")}
            className={`absolute inset-0 h-full w-full object-contain ${loadState === "ready" ? "" : "invisible"}`}
          />
        ) : null}
      </div>
    </div>
  );
}

export function ShareCardModal({ profile, score, onClose }: ShareCardModalProps) {
  const { themeMode } = usePassports();
  const [format, setFormat] = useState<CardFormat>("og");
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "manual">("idle");
  const [cardStatus, setCardStatus] = useState<"preparing" | "ready" | "error">("preparing");
  const [retry, setRetry] = useState(0);
  const [prepared, setPrepared] = useState<StoredCard | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const shareable = profile.visibility !== "private";
  const revision = shareable ? cardRevision(makeCardSnapshot(profile, score)) : "";
  const card = shareable && prepared?.dataVersion === profile.shareCardDataVersion && prepared
    ? { ...prepared.card, theme: themeMode } : null;
  const shareUrl = typeof window === "undefined" || !card
    ? ""
    : new URL(cardSharePath(card), window.location.origin).href;
  const imagePath = card ? cardImagePath(card, format) : "";
  const highlightText = card ? shareCardHighlights(card, prepared?.percentiles).lines.join(" · ") : "";
  const cardStatsText = card ? shareCardStats(card).map(({ value, label }) => `${value} ${label}`).join(", ") : "";
  const cardAlt = card
    ? `${card.name}'s Traveller Class card: ${getCardClass(card).name}${cardStatsText ? `, ${cardStatsText}` : ""}${isPositiveShareCardStat(card.points) ? `, ${card.points} points` : ""}${highlightText ? `. ${highlightText}` : ""}`
    : "";
  useEffect(() => {
    if (!shareable) return;
    let active = true;
    setCardStatus("preparing");
    void ensureStoredCard(profile.username, profile.shareCardDataVersion).then(stored => {
      if (active) { setPrepared(stored); setCardStatus("ready"); }
    }).catch(() => { if (active) setCardStatus("error"); });
    return () => { active = false; };
    // Theme/format changes reuse the six already-stored PNGs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revision, profile.shareCardDataVersion, profile.username, retry, shareable]);

  useEffect(() => {
    const dialog = dialogRef.current;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog?.showModal();
    return () => {
      dialog?.close();
      // React can remove the dialog before close() runs, bypassing the native
      // dialog's focus restoration. Restore the still-connected opener explicitly.
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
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
            {!shareable
              ? "Sharing is off while your passport is private."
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

      {shareable ? <>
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

      {cardStatus === "ready" && card ? <CardPreview
        key={imagePath}
        src={imagePath}
        format={format}
        alt={cardAlt}
      /> : <p role="status" className="mt-5 text-sm text-[var(--ink-soft)]">
        {cardStatus === "preparing" ? "Preparing your share card…" : <>
          Your card couldn’t be saved. <button type="button" onClick={() => setRetry(value => value + 1)} className="min-h-11 underline">Try again</button>
        </>}
      </p>}

      {cardStatus === "ready" && card ? <>
      {highlightText ? <p className="mt-3 text-sm font-semibold text-[var(--ink)]">{highlightText}</p> : null}
      <div className="mt-4 flex flex-wrap gap-2">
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
        <a
          href={imagePath}
          onClick={async event => {
            event.preventDefault();
            const response = await fetch(imagePath);
            if (!response.ok) { setCardStatus("error"); return; }
            const url = URL.createObjectURL(await response.blob());
            const link = document.createElement("a");
            link.href = url;
            link.download = `travel-memories-${profile.username}-${format}.png`;
            link.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
          }}
          download={`travel-memories-${profile.username}-${format}.png`}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--line)] px-4 text-xs font-semibold"
        >
          <Download className="h-3.5 w-3.5" /> Download PNG
        </a>
      </div></> : null}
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
      </> : null}
    </dialog>
  );
}
