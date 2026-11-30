"use client";

import React, { useEffect, useMemo, useState } from "react";
import { BookOpen, ChevronLeft, ChevronRight, Globe2, LayoutGrid, Plus } from "lucide-react";
import { StampVisual } from "@/components/StampVisual";
import type { Profile, Stamp } from "@/lib/types";

interface PassportBookletProps {
  profile: Profile;
  stamps: Stamp[];
  canEdit?: boolean;
  onOpenUpload?: () => void;
}

const COVER_STYLES: Record<Profile["coverColor"], { bg: string; accent: string }> = {
  navy: { bg: "#202D48", accent: "#F3C9AD" },
  coral: { bg: "#8F3728", accent: "#FCF8F2" },
  sand: { bg: "#5B4A3A", accent: "#F3C9AD" },
};

export function PassportBooklet({
  profile,
  stamps,
  canEdit = false,
  onOpenUpload,
}: PassportBookletProps) {
  const [viewMode, setViewMode] = useState<"passport" | "grid">(profile.preferredAlbumView || "passport");
  const [spreadIndex, setSpreadIndex] = useState(0); // 0 = Cover + Page 1

  const visibleStamps = useMemo(() => stamps.filter((s) => !s.isHidden), [stamps]);

  // Group into pages of 4 stamps each
  const pages = useMemo(() => {
    const chunks: Stamp[][] = [];
    for (let i = 0; i < visibleStamps.length; i += 4) {
      chunks.push(visibleStamps.slice(i, i + 4));
    }
    if (chunks.length === 0) chunks.push([]);
    return chunks;
  }, [visibleStamps]);

  const totalSpreads = Math.max(1, Math.ceil((pages.length + 1) / 2));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (viewMode !== "passport") return;
      if (e.key === "ArrowRight") setSpreadIndex((i) => Math.min(totalSpreads - 1, i + 1));
      if (e.key === "ArrowLeft") setSpreadIndex((i) => Math.max(0, i - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [viewMode, totalSpreads]);

  const cover = COVER_STYLES[profile.coverColor] ?? COVER_STYLES.navy;
  const leftPageIdx = spreadIndex * 2 - 1; // -1 means Cover
  const rightPageIdx = spreadIndex * 2;

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-full border border-[var(--line)] bg-[var(--paper-warm)] p-1">
          <button
            type="button"
            onClick={() => setViewMode("passport")}
            className={`font-mono-code inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11px] uppercase tracking-[0.1em] transition ${
              viewMode === "passport"
                ? "bg-[var(--ink)] text-[var(--paper)]"
                : "text-[var(--ink-soft)]"
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" /> Passport booklet
          </button>
          <button
            type="button"
            onClick={() => setViewMode("grid")}
            className={`font-mono-code inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11px] uppercase tracking-[0.1em] transition ${
              viewMode === "grid"
                ? "bg-[var(--ink)] text-[var(--paper)]"
                : "text-[var(--ink-soft)]"
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" /> Grid ({visibleStamps.length})
          </button>
        </div>

        {canEdit && onOpenUpload ? (
          <button
            type="button"
            onClick={onOpenUpload}
            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--coral)] px-4 py-2 text-xs font-semibold text-[#FCF8F2] transition hover:bg-[var(--coral-deep)]"
          >
            <Plus className="h-3.5 w-3.5" /> Upload real stamp
          </button>
        ) : null}
      </div>

      {viewMode === "grid" ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
          {visibleStamps.map((stamp) => (
            <div
              key={stamp.id}
              className="flex justify-center rounded-2xl border border-[var(--line)] bg-[var(--paper)] p-4"
            >
              <StampVisual stamp={stamp} hideExactDates={profile.hideExactDates} />
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Two-page passport spread */}
          <div className="grid overflow-hidden rounded-3xl border border-[var(--line)] shadow-xl md:grid-cols-2">
            {/* Left Page (Cover on spread 0, else visa page) */}
            {leftPageIdx === -1 ? (
              <div
                className="flex min-h-[460px] flex-col items-center justify-between p-8 text-center"
                style={{ backgroundColor: cover.bg, color: cover.accent }}
              >
                <p className="font-mono-code text-[11px] uppercase tracking-[0.2em] opacity-80">
                  COLLECTOR PASSPORT · NO. TM-{profile.username.slice(0, 6).toUpperCase()}
                </p>

                <div className="flex flex-col items-center gap-5">
                  <div
                    className="flex h-24 w-24 items-center justify-center rounded-full border-2"
                    style={{ borderColor: `${cover.accent}66` }}
                  >
                    <Globe2 className="h-11 w-11" />
                  </div>
                  {/* Approved wordmark on cover, zero real country emblems */}
                  <h3 className="wordmark text-3xl text-[#FCF8F2]">Travel Memories</h3>
                  <p className="font-mono-code text-xs uppercase tracking-[0.16em] opacity-85">
                    {profile.displayName} · @{profile.username}
                  </p>
                </div>

                <p className="font-mono-code text-[10px] uppercase tracking-[0.18em] opacity-65">
                  ORIGINAL TRAVEL JOURNAL · NOT AN OFFICIAL DOCUMENT
                </p>
              </div>
            ) : (
              <VisaPage
                pageNumber={leftPageIdx + 1}
                stamps={pages[leftPageIdx] ?? []}
                hideExactDates={profile.hideExactDates}
              />
            )}

            {/* Right Page */}
            <VisaPage
              pageNumber={rightPageIdx + 1}
              stamps={pages[rightPageIdx] ?? []}
              hideExactDates={profile.hideExactDates}
              isRightPage
            />
          </div>

          {/* Flip Controls */}
          <div className="flex items-center justify-between">
            <button
              type="button"
              disabled={spreadIndex === 0}
              onClick={() => setSpreadIndex((i) => Math.max(0, i - 1))}
              className="font-mono-code inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--paper)] px-4 py-2 text-xs uppercase tracking-[0.1em] text-[var(--ink)] disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" /> Prev page
            </button>
            <span className="font-mono-code text-xs uppercase tracking-[0.12em] text-[var(--ink-soft)]">
              Spread {spreadIndex + 1} of {totalSpreads} · Use ← → keys
            </span>
            <button
              type="button"
              disabled={spreadIndex >= totalSpreads - 1}
              onClick={() => setSpreadIndex((i) => Math.min(totalSpreads - 1, i + 1))}
              className="font-mono-code inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--paper)] px-4 py-2 text-xs uppercase tracking-[0.1em] text-[var(--ink)] disabled:opacity-40"
            >
              Next page <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function VisaPage({
  pageNumber,
  stamps,
  hideExactDates,
  isRightPage = false,
}: {
  pageNumber: number;
  stamps: Stamp[];
  hideExactDates: boolean;
  isRightPage?: boolean;
}) {
  return (
    <div
      className={`relative flex min-h-[460px] flex-col justify-between bg-[var(--paper)] p-6 ${
        isRightPage ? "md:border-l md:border-[var(--line)]" : ""
      }`}
      style={{
        backgroundImage:
          "radial-gradient(circle at 50% 50%, rgba(189, 80, 62, 0.04) 0%, transparent 65%)",
      }}
    >
      <div className="flex items-center justify-between border-b border-dashed border-[var(--line)] pb-2">
        <span className="font-mono-code text-[10px] uppercase tracking-[0.16em] text-[var(--ink-soft)]">
          VISAS / STAMPS
        </span>
        <span className="font-mono-code text-[10px] uppercase tracking-[0.16em] text-[var(--ink-soft)]">
          PAGE {String(pageNumber).padStart(2, "0")}
        </span>
      </div>

      {stamps.length === 0 ? (
        <div className="flex flex-1 items-center justify-center text-center">
          <p className="font-mono-code text-xs uppercase tracking-[0.12em] text-[var(--ink-soft)] opacity-60">
            Blank visa page — waiting for your next border crossing
          </p>
        </div>
      ) : (
        <div className="grid flex-1 grid-cols-2 place-items-center gap-4 py-4">
          {stamps.map((stamp) => (
            <StampVisual key={stamp.id} stamp={stamp} size="sm" hideExactDates={hideExactDates} />
          ))}
        </div>
      )}

      <div className="border-t border-dashed border-[var(--line)] pt-2 text-center">
        <span className="font-mono-code text-[9.5px] uppercase tracking-[0.18em] text-[var(--ink-soft)] opacity-55">
          TRAVEL MEMORIES · PASSPORT BOOKLET
        </span>
      </div>
    </div>
  );
}
