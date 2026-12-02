"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, Copy, Download, ExternalLink, X } from "lucide-react";
import { CARD_DIMENSIONS, cardImagePath, cardSharePath, cardRevision, getCardClass, isCardOwner, makeCardSnapshot, xShareIntent, xShareText, type CardFormat, type CardSnapshot } from "@/lib/share-card";
import { ensureStoredCard, type StoredCard } from "@/lib/stored-share-cards";
import { isPositiveShareCardStat, shareCardHighlights, shareCardStats } from "@/lib/share-card-highlights";
import { loadCanonicalShareCard } from "@/lib/canonical-share-card";
import { isSharedDatabasePreview } from "@/lib/shared-preview";
import type { Profile, ScoreBreakdown } from "@/lib/types";
import { usePassports } from "@/lib/passport-store";
import { usePalette } from "@/components/PaletteProvider";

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

function textOnlyXIntent(url: string): string {
  const intent = new URL("https://x.com/intent/post");
  intent.searchParams.set("text", "What kind of traveller are you? Find yours 👇");
  intent.searchParams.set("url", url);
  return intent.toString();
}

function CardPreview({ src, format, alt }: { src: string; format: CardFormat; alt: string }) {
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  const { width, height } = CARD_DIMENSIONS[format];
  const imageUrl = attempt === 0 ? src : `${src}?previewAttempt=${attempt}`;

  return (
    <div className="mt-4 flex justify-center rounded-2xl bg-[var(--paper-stage)] p-3 sm:p-5">
      <div
        className="relative grid w-full place-items-center overflow-hidden rounded-xl bg-[var(--paper-elevated)]"
        style={{ aspectRatio: `${width} / ${height}`, maxWidth: `${42 * width / height}dvh` }}
      >
        {loadState === "loading" ? <p role="status" className="text-center text-xs text-[var(--muted)]">Preparing preview…</p> : null}
        {loadState === "error" ? (
          <button
            type="button"
            onClick={() => {
              setLoadState("loading");
              setAttempt((value) => value + 1);
            }}
            className="min-h-11 px-3 text-center text-xs font-semibold text-[var(--muted)] underline underline-offset-4"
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

export function ShareCardPreparationStatus({ status, onRetry }: {
  status: "preparing" | "error";
  onRetry: () => void;
}) {
  return status === "error" ? (
    <p role="status" className="mt-5 text-sm text-[var(--muted)]">
      Your card couldn’t be saved. <button type="button" onClick={onRetry} className="min-h-11 underline">Try again</button>
    </p>
  ) : <p role="status" className="mt-5 text-sm text-[var(--muted)]">Preparing your share card…</p>;
}

export function NativeShareIntentFallback({ href, visible }: { href: string; visible: boolean }) {
  return visible ? <a href={href} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center rounded-full border border-[var(--rule)] px-4 text-xs font-semibold">Open X</a> : null;
}

export function ShareCardModal({ profile, score, onClose }: ShareCardModalProps) {
  const { themeMode } = usePassports();
  const paletteId = usePalette();
  const [format, setFormat] = useState<CardFormat>("og");
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "manual">("idle");
  const [cardStatus, setCardStatus] = useState<"preparing" | "ready" | "error">("preparing");
  const [previewResult, setPreviewResult] = useState<{
    key: string;
    status: "loading" | "error" | "ready";
    card: CardSnapshot | null;
  }>({ key: "", status: "loading", card: null });
  const [retry, setRetry] = useState(0);
  const [prepared, setPrepared] = useState<StoredCard | null>(null);
  const [shareFile, setShareFile] = useState<File | null>(null);
  const [showXComposer, setShowXComposer] = useState(false);
  const [imageCopyStatus, setImageCopyStatus] = useState<"idle" | "copied" | "failed">("idle");
  const dialogRef = useRef<HTMLDialogElement>(null);
  const shareable = profile.visibility !== "private";
  const previewLimited = isSharedDatabasePreview() && isCardOwner(profile.id);
  const revision = shareable ? cardRevision(makeCardSnapshot(profile, score, undefined, paletteId)) : "";
  const previewKey = `${profile.id}/${revision}`;
  const currentPreview = previewResult.key === previewKey ? previewResult : { key: previewKey, status: "loading" as const, card: null };
  const storedCard = shareable && prepared && prepared.dataVersion === profile.shareCardDataVersion &&
    prepared.card.paletteId === paletteId
    ? { ...prepared.card, theme: themeMode } : null;
  const card = shareable
    ? previewLimited
      ? currentPreview.card ? { ...currentPreview.card, paletteId, theme: themeMode } : null
      : storedCard
    : null;
  const fallbackQuery = new URLSearchParams({ palette: paletteId });
  if (themeMode === "night") fallbackQuery.set("theme", "night");
  const sharePath = card ? cardSharePath(card) : `/@${encodeURIComponent(profile.username)}/card?${fallbackQuery.toString()}`;
  const shareUrl = typeof window === "undefined" ? sharePath : new URL(sharePath, window.location.origin).href;
  const imagePath = !previewLimited && card ? cardImagePath(card, format) : "";
  const intentUrl = card ? xShareIntent(card, shareUrl) : textOnlyXIntent(shareUrl);
  const tweetText = card ? xShareText(card, shareUrl) : "What kind of traveller are you? Find yours 👇";
  const highlights = card ? shareCardHighlights(card, prepared?.percentiles) : null;
  const highlightText = highlights && (highlights.includesHomePercentile || highlights.includesWorldPercentile)
    ? highlights.lines.join(" · ") : "";
  const cardStatsText = card ? shareCardStats(card).map(({ value, label }) => `${value} ${label}`).join(", ") : "";
  const cardAlt = card
    ? `${card.name}'s Traveller Class card: ${getCardClass(card).name}${cardStatsText ? `, ${cardStatsText}` : ""}${isPositiveShareCardStat(card.points) ? `, ${card.points} points` : ""}${highlightText ? `. ${highlightText}` : ""}`
    : "";
  useEffect(() => {
    if (!shareable) return;
    let active = true;
    if (previewLimited) {
      setPreviewResult({ key: previewKey, status: "loading", card: null });
      void loadCanonicalShareCard(profile.username).then(source => {
        if (!source || source.card.storageOwner !== profile.id) throw new Error("Current public card is unavailable.");
        if (active) setPreviewResult({ key: previewKey, status: "ready", card: source.card });
      }).catch(() => {
        if (active) setPreviewResult({ key: previewKey, status: "error", card: null });
      });
      return () => { active = false; };
    }
    setCardStatus("preparing");
    void ensureStoredCard(profile.username, profile.shareCardDataVersion).then(stored => {
      if (active) { setPrepared(stored); setCardStatus("ready"); }
    }).catch(() => { if (active) setCardStatus("error"); });
    return () => { active = false; };
    // Theme/format changes reuse the six already-stored PNGs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewKey, profile.shareCardDataVersion, profile.username, profile.id, retry, shareable, previewLimited]);

  useEffect(() => {
    if (previewLimited || !imagePath || !card) { setShareFile(null); return; }
    let active = true;
    setShareFile(null);
    setImageCopyStatus("idle");
    void fetch(imagePath).then(response => {
      if (!response.ok) throw new Error("Card image could not be loaded.");
      return response.blob();
    }).then(blob => {
      if (active) setShareFile(new File([blob], `travel-memories-${profile.username}-${format}.png`, { type: "image/png" }));
    }).catch(() => { if (active) setShareFile(null); });
    return () => { active = false; };
  }, [imagePath, profile.username, format, previewLimited]);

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

  const copyImage = async () => {
    if (!shareFile || !navigator.clipboard?.write || typeof ClipboardItem === "undefined") {
      setImageCopyStatus("failed");
      return;
    }
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": shareFile })]);
      setImageCopyStatus("copied");
    } catch {
      setImageCopyStatus("failed");
    }
  };

  const shareOnX = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (!card || !shareFile || typeof navigator.share !== "function" || typeof navigator.canShare !== "function") return;
    try {
      if (!navigator.canShare({ files: [shareFile] })) return;
    } catch { return; }
    event.preventDefault();
    try {
      void navigator.share({ files: [shareFile], text: tweetText, url: shareUrl }).then(
        () => setShowXComposer(true),
        () => setShowXComposer(true),
      );
    } catch { setShowXComposer(true); }
  };

  return (
    <dialog
      ref={dialogRef}
      onCancel={onClose}
      aria-labelledby="share-card-title"
      className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-3xl border border-[var(--rule)] bg-[var(--paper)] p-5 text-[var(--ink)] shadow-2xl backdrop:bg-black/65 sm:p-6"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="share-card-title" className="font-display text-2xl">Share Traveller Class</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">
            {!shareable
              ? "Sharing is off while your passport is private."
              : previewLimited
                ? "Share the current public summary by link or X."
                : "Anyone with the link can see this card, not your passport."}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close share modal"
          className="shrink-0 rounded-full border border-[var(--rule)] p-3"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {shareable && previewLimited ? <>
        <p role="note" className="mt-5 rounded-2xl border border-[var(--rule)] bg-[var(--paper-warm)] p-4 text-sm text-[var(--ink)]">
          Card images are off in this shared preview. You can share current public details by text or link.
        </p>
        {currentPreview.status === "loading" ? <p role="status" className="mt-3 text-sm text-[var(--muted)]">Loading current public details…</p> : null}
        {currentPreview.status === "error" ? <p role="status" className="mt-3 text-sm text-[var(--muted)]">Current public details aren’t available. The profile link contains no card image.</p> : null}
        <p className="mt-3 text-sm font-semibold text-[var(--ink)]">{tweetText}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <a
            href={intentUrl}
            onClick={shareOnX}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[var(--coral)] px-4 text-xs font-semibold text-[var(--button-ink)] hover:bg-[var(--coral-hover)]"
          >
            <ExternalLink className="h-3.5 w-3.5" /> Share on X
          </a>
          <NativeShareIntentFallback href={intentUrl} visible={showXComposer} />
          <button
            type="button"
            onClick={copyLink}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--rule)] px-4 text-xs font-semibold"
          >
            {copyStatus === "copied" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span aria-live="polite">{copyStatus === "copied" ? "Link copied" : "Copy profile link"}</span>
          </button>
        </div>
        {copyStatus === "manual" ? (
          <label className="mt-4 block text-sm">
            Copy this profile link
            <input
              readOnly
              type="url"
              value={shareUrl}
              onFocus={(event) => event.currentTarget.select()}
              className="mt-1 w-full rounded-xl border border-[var(--rule)] p-2"
            />
          </label>
        ) : null}
      </> : null}

      {shareable && !previewLimited ? <>
      <div className="mt-4 inline-flex flex-wrap rounded-full border border-[var(--rule)] bg-[var(--paper-warm)] p-1" role="group" aria-label="Image format">
        {formats.map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={format === value}
            onClick={() => setFormat(value)}
            className={`font-mono-code min-h-10 rounded-full px-3.5 text-[11px] uppercase tracking-[0.1em] ${
              format === value ? "bg-[var(--ink)] text-[var(--paper)]" : "text-[var(--muted)]"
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
      /> : <ShareCardPreparationStatus
        status={cardStatus === "error" ? "error" : "preparing"}
        onRetry={() => setRetry(value => value + 1)}
      />}

      {cardStatus === "ready" && card ? <>
      {highlightText ? <p className="mt-3 text-sm font-semibold text-[var(--ink)]">{highlightText}</p> : null}
      <div className="mt-4 flex flex-wrap gap-2">
            <a
              href={intentUrl}
              onClick={shareOnX}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[var(--coral)] px-4 text-xs font-semibold text-[var(--button-ink)] hover:bg-[var(--coral-hover)]"
            >
              <ExternalLink className="h-3.5 w-3.5" /> Share on X
            </a>
            <NativeShareIntentFallback href={intentUrl} visible={showXComposer} />
            <button
              type="button"
              onClick={copyImage}
              disabled={!shareFile}
              className="hidden min-h-11 items-center gap-1.5 rounded-full border border-[var(--rule)] px-4 text-xs font-semibold disabled:opacity-50 md:inline-flex"
            >
              {imageCopyStatus === "copied" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span aria-live="polite">{imageCopyStatus === "copied" ? "Image copied" : "Copy image"}</span>
            </button>
            <button
              type="button"
              onClick={copyLink}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--rule)] px-4 text-xs font-semibold"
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
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--rule)] px-4 text-xs font-semibold"
        >
          <Download className="h-3.5 w-3.5" /> Download PNG
        </a>
      </div></> : null}
      {copyStatus === "manual" ? (
        <label className="mt-4 block text-sm">
          Copy this {previewLimited ? "profile" : "card"} link
          <input
            readOnly
            type="url"
            value={shareUrl}
            onFocus={(event) => event.currentTarget.select()}
            className="mt-1 w-full rounded-xl border border-[var(--rule)] p-2"
          />
        </label>
      ) : null}
      {imageCopyStatus === "failed" ? <p role="status" className="mt-3 text-sm text-[var(--muted)]">Image copy isn’t available in this browser.</p> : null}
      </> : null}
    </dialog>
  );
}
