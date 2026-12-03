"use client";

import React, { useEffect, useState } from "react";
import { Check, Copy, Download, ExternalLink, X } from "lucide-react";
import { CARD_DIMENSIONS, cardImagePath, cardSharePath, cardRevision, getCardClass, makeCardSnapshot, xShareIntent, xShareText, type CardFormat, type CardSnapshot } from "@/lib/share-card";
import { ensureStoredCard, type StoredCard } from "@/lib/stored-share-cards";
import { isPositiveShareCardStat, shareCardHighlights, shareCardStats } from "@/lib/share-card-highlights";
import type { Profile, ScoreBreakdown } from "@/lib/types";
import { usePassports } from "@/lib/passport-store";
import { usePalette } from "@/components/PaletteProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";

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
        {loadState === "loading" ? <>
          <p role="status" className="sr-only">Preparing preview…</p>
          <Skeleton aria-hidden="true" className="absolute inset-0 rounded-none" />
        </> : null}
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
      Your card couldn’t be saved. <Button type="button" onClick={onRetry} variant="link" size="touch" className="underline-offset-auto">Try again</Button>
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
  const [retry, setRetry] = useState(0);
  const [prepared, setPrepared] = useState<StoredCard | null>(null);
  const [shareFile, setShareFile] = useState<File | null>(null);
  const [showXComposer, setShowXComposer] = useState(false);
  const [imageCopyStatus, setImageCopyStatus] = useState<"idle" | "copied" | "failed">("idle");
  const shareable = profile.visibility !== "private";
  const revision = shareable ? cardRevision(makeCardSnapshot(profile, score, undefined, paletteId)) : "";
  const storedCard = shareable && prepared && prepared.dataVersion === profile.shareCardDataVersion &&
    prepared.card.paletteId === paletteId
    ? { ...prepared.card, theme: themeMode } : null;
  const card = shareable ? storedCard : null;
  const fallbackQuery = new URLSearchParams({ palette: paletteId });
  if (themeMode === "night") fallbackQuery.set("theme", "night");
  const sharePath = card ? cardSharePath(card) : `/@${encodeURIComponent(profile.username)}/card?${fallbackQuery.toString()}`;
  const shareUrl = typeof window === "undefined" ? sharePath : new URL(sharePath, window.location.origin).href;
  const imagePath = card ? cardImagePath(card, format) : "";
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
    setCardStatus("preparing");
    void ensureStoredCard(profile.username, profile.shareCardDataVersion).then(stored => {
      if (active) { setPrepared(stored); setCardStatus("ready"); }
    }).catch(() => { if (active) setCardStatus("error"); });
    return () => { active = false; };
    // Theme/format changes reuse the six already-stored PNGs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revision, profile.shareCardDataVersion, profile.username, profile.id, retry, shareable]);

  useEffect(() => {
    if (!imagePath || !card) { setShareFile(null); return; }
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
  }, [imagePath, profile.username, format]);

  // Return focus to the opener ourselves: Radix's own restore can capture the
  // dialog's close button when Strict Mode mounts effects twice.
  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    return () => { if (opener?.isConnected) opener.focus({ preventScroll: true }); };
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
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
    {/* Above the paper texture, as the native top-layer dialog was; backdrop clicks don't close it. */}
    <DialogContent
      onCloseAutoFocus={(event) => event.preventDefault()}
      onInteractOutside={(event) => event.preventDefault()}
      overlayClassName="z-[70] bg-black/65 backdrop-blur-none"
      className="z-[70] max-h-[calc(100dvh-2rem)] max-w-2xl overflow-y-auto border-[var(--rule)] p-5 sm:p-6"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <DialogTitle className="font-display text-2xl">Share Traveller Class</DialogTitle>
          <DialogDescription className="mt-1 text-sm text-[var(--muted)]">
            {!shareable
              ? "Sharing is off while your passport is private."
              : "Anyone with the link can see this card, not your passport."}
          </DialogDescription>
        </div>
        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={onClose}
          aria-label="Close share modal"
          className="shrink-0 border-[var(--rule)] bg-transparent p-3 text-inherit"
        >
          <X className="h-4 w-4" />
        </Button>
      </div>

      {shareable ? <>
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
            <Button
              type="button"
              onClick={copyLink}
              variant="outline" size="touch" className="border-[var(--rule)] bg-transparent px-4 text-xs font-semibold text-inherit"
            >
              {copyStatus === "copied" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span aria-live="polite">{copyStatus === "copied" ? "Link copied" : "Copy card link"}</span>
            </Button>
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
        <Label className="mt-4 block text-sm">
          Copy this link
          <Input
            readOnly
            type="url"
            value={shareUrl}
            onFocus={(event) => event.currentTarget.select()}
            className="mt-1 border-[var(--rule)] bg-transparent p-2"
          />
        </Label>
      ) : null}
      {imageCopyStatus === "failed" ? <p role="status" className="mt-3 text-sm text-[var(--muted)]">Image copy isn’t available in this browser.</p> : null}
      </> : null}
    </DialogContent>
    </Dialog>
  );
}
