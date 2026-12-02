"use client";

import React, { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { BookOpen, ChevronLeft, ChevronRight, Globe2, LayoutGrid, Plus, Trash2 } from "lucide-react";
import { StampVisual } from "@/components/StampVisual";
import { buildPassportStampPages, getPassportPageView, passportSwipeDirection, turnPassportPage } from "@/lib/passport-pages";
import type { Profile, Stamp } from "@/lib/types";
import styles from "./PassportBooklet.module.css";

interface PassportBookletProps {
  profile: Profile;
  stamps: Stamp[];
  focusStampId?: string | null;
  onStampFocused?: () => void;
  canEdit?: boolean;
  onOpenUpload?: (trigger: HTMLButtonElement) => void;
  onDeleteStamp?: (stampId: string) => Promise<boolean>;
}

const COVER_STYLES: Record<Profile["coverColor"], { bg: string; accent: string }> = {
  navy: { bg: "#202D48", accent: "#F3C9AD" },
  coral: { bg: "#8F3728", accent: "#FCF8F2" },
  sand: { bg: "#5B4A3A", accent: "#F3C9AD" },
};

const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)]";
const singlePageQuery = "(width < 48rem)";

function subscribeToSinglePage(callback: () => void) {
  const media = window.matchMedia(singlePageQuery);
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}

function getSinglePage() {
  return window.matchMedia(singlePageQuery).matches;
}

export function PassportBooklet({
  profile,
  stamps,
  focusStampId,
  onStampFocused,
  canEdit = false,
  onOpenUpload,
  onDeleteStamp,
}: PassportBookletProps) {
  const [viewMode, setViewMode] = useState<"passport" | "grid">(profile.preferredAlbumView || "passport");
  const [{ cursor, direction }, setTurn] = useState<{ cursor: number; direction: -1 | 0 | 1 }>({
    cursor: 0,
    direction: 0,
  });
  const singlePage = useSyncExternalStore(subscribeToSinglePage, getSinglePage, () => false);
  const pagesId = useId();
  const touchStart = useRef<{ id: number; x: number; y: number } | null>(null);
  const bookletRef = useRef<HTMLDivElement>(null);

  const visibleStamps = useMemo(() => stamps.filter((s) => !s.isHidden), [stamps]);

  const pages = useMemo(() => buildPassportStampPages(visibleStamps), [visibleStamps]);

  const pageCount = pages.length + 1;
  const { index, count, firstPage, lastPage } = getPassportPageView(cursor, pageCount, singlePage);

  useEffect(() => {
    if (!focusStampId) return;
    const page = pages.findIndex((stampsOnPage) => stampsOnPage.some((stamp) => stamp.id === focusStampId));
    if (page < 0) return;
    setViewMode("passport");
    setTurn({ cursor: page + 1, direction: 0 });
    // Select the saved page without scrolling a restored header opener offscreen.
    if (bookletRef.current?.contains(document.activeElement)) {
      bookletRef.current.scrollIntoView({ block: "start" });
    }
    onStampFocused?.();
  }, [focusStampId, onStampFocused, pages]);

  const cover = COVER_STYLES[profile.coverColor] ?? COVER_STYLES.navy;
  const position = singlePage
    ? firstPage === 0 ? "Cover" : `Page ${firstPage} of ${pages.length}`
    : `Spread ${index + 1} of ${count}`;

  function turn(step: -1 | 1) {
    setTurn((current) => {
      const next = turnPassportPage(current.cursor, pageCount, singlePage, step);
      return next === current.cursor ? current : { cursor: next, direction: step };
    });
  }

  if (visibleStamps.length === 0) {
    return (
      <div ref={bookletRef} className="rounded-3xl border border-dashed border-[var(--rule)] bg-[var(--paper-warm)] p-8 text-center">
        <p className="font-display text-xl text-[var(--ink)]">No stamps yet. Start your passport with a real border stamp.</p>
        {canEdit && onOpenUpload ? (
          <button
            type="button"
            onClick={(event) => onOpenUpload(event.currentTarget)}
            className={`${focusRing} mt-4 inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[var(--coral)] px-4 py-2 text-xs font-semibold text-[#FCF8F2] transition hover:bg-[var(--coral-deep)]`}
          >
            <Plus className="h-3.5 w-3.5" /> Upload your first stamp
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <div ref={bookletRef} className="scroll-mt-20 space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-full border border-[var(--line)] bg-[var(--paper-warm)] p-1">
          <button
            type="button"
            aria-pressed={viewMode === "passport"}
            onClick={() => {
              setViewMode("passport");
              setTurn((current) => ({ ...current, direction: 0 }));
            }}
            className={`${focusRing} font-mono-code inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11px] uppercase tracking-[0.1em] transition ${
              viewMode === "passport"
                ? "bg-[var(--ink)] text-[var(--paper)]"
                : "text-[var(--ink-soft)]"
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" /> Passport booklet
          </button>
          <button
            type="button"
            aria-pressed={viewMode === "grid"}
            onClick={() => setViewMode("grid")}
            className={`${focusRing} font-mono-code inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11px] uppercase tracking-[0.1em] transition ${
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
            onClick={(event) => onOpenUpload(event.currentTarget)}
            className={`${focusRing} inline-flex scroll-my-24 items-center gap-1.5 rounded-full bg-[var(--coral)] px-4 py-2 text-xs font-semibold text-[#FCF8F2] transition hover:bg-[var(--coral-deep)]`}
          >
            <Plus className="h-3.5 w-3.5" /> Upload real stamp
          </button>
        ) : null}
      </div>

      {viewMode === "grid" ? (
        <ul aria-label="Stamp grid" role="list" className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
          {visibleStamps.map((stamp) => (
            <li
              key={stamp.id}
              className="relative flex min-w-0 justify-center rounded-2xl border border-[var(--rule)] bg-[var(--paper)] p-3 sm:p-4"
            >
              <StampVisual stamp={stamp} hideExactDates={profile.hideExactDates} />
              {canEdit && onDeleteStamp ? <DeleteStampButton stamp={stamp} onDelete={onDeleteStamp} /> : null}
            </li>
          ))}
        </ul>
      ) : (
        <div
          className="space-y-4"
          role="group"
          aria-label="Passport pages"
          onKeyDown={(event) => {
            if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
            if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
            event.preventDefault();
            turn(event.key === "ArrowRight" ? 1 : -1);
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              aria-disabled={index === 0}
              aria-controls={pagesId}
              aria-keyshortcuts="ArrowLeft"
              onClick={() => turn(-1)}
              className={`${focusRing} font-mono-code order-1 inline-flex items-center gap-1.5 rounded-full border border-[var(--rule)] bg-[var(--paper)] px-4 py-2 text-xs uppercase tracking-[0.1em] text-[var(--ink)] aria-disabled:text-[var(--muted)]`}
            >
              <ChevronLeft className="h-4 w-4" /> Prev page
            </button>
            <button
              type="button"
              aria-disabled={index === count - 1}
              aria-controls={pagesId}
              aria-keyshortcuts="ArrowRight"
              onClick={() => turn(1)}
              className={`${focusRing} font-mono-code order-3 inline-flex items-center gap-1.5 rounded-full border border-[var(--rule)] bg-[var(--paper)] px-4 py-2 text-xs uppercase tracking-[0.1em] text-[var(--ink)] aria-disabled:text-[var(--muted)]`}
            >
              Next page <ChevronRight className="h-4 w-4" />
            </button>
            <div className="order-4 w-full text-center md:order-2 md:w-auto">
              <p role="status" className="font-mono-code text-xs uppercase tracking-[0.12em] text-[var(--ink)]">
                <span aria-hidden="true">{firstPage === 0 ? "Cover" : `Page ${firstPage} of ${pages.length}`}</span>
                <span className="sr-only">{position}</span>
              </p>
            </div>
          </div>
          <div
            id={pagesId}
            className={styles.pages}
            onPointerDown={(event) => {
              if (event.pointerType !== "touch" || !event.isPrimary) return;
              if (event.target instanceof Element && event.target.closest(
                "button, a, input, select, textarea, label, summary, [role='button'], [role='link'], [contenteditable='true'], [tabindex]:not([tabindex='-1'])",
              )) {
                touchStart.current = null;
                return;
              }
              touchStart.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
              event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerCancel={(event) => {
              if (touchStart.current?.id === event.pointerId) touchStart.current = null;
            }}
            onPointerUp={(event) => {
              const start = touchStart.current;
              if (start?.id !== event.pointerId) return;
              touchStart.current = null;
              const step = passportSwipeDirection(event.clientX - start.x, event.clientY - start.y);
              if (step) turn(step);
            }}
          >
            <div
              key={firstPage}
              className={`grid overflow-hidden rounded-3xl border border-[var(--rule)] shadow-xl md:grid-cols-2 ${
                direction === 1 ? styles.forward : direction === -1 ? styles.backward : ""
              }`}
            >
              {firstPage === 0 ? (
                <div
                  className="paper-cover flex min-h-[460px] min-w-0 max-w-full flex-col items-center justify-between p-8 text-center"
                  style={{ backgroundColor: cover.bg, color: cover.accent }}
                >
                  <p className="font-mono-code text-[11px] uppercase tracking-[0.2em] opacity-80">
                    COLLECTOR PASSPORT
                  </p>

                  <div className="flex w-full min-w-0 max-w-full flex-col items-center gap-5">
                    <div
                      className="flex h-24 w-24 items-center justify-center rounded-full border-2"
                      style={{ borderColor: `${cover.accent}66` }}
                    >
                      <Globe2 className="h-11 w-11" />
                    </div>
                    <h3 className="wordmark text-3xl text-[#FCF8F2]">Travel Memories</h3>
                    <p className="font-mono-code w-full max-w-full text-xs uppercase tracking-[0.16em] opacity-85 [overflow-wrap:anywhere]">
                      {profile.displayName} · @{profile.username}
                    </p>
                  </div>

                  <p className="font-mono-code text-[10px] uppercase tracking-[0.18em] opacity-65">
                    ORIGINAL TRAVEL JOURNAL · NOT A TRAVEL DOCUMENT
                  </p>
                </div>
              ) : (
                <VisaPage
                  pageNumber={firstPage}
                  stamps={pages[firstPage - 1]}
                  hideExactDates={profile.hideExactDates}
                  canEdit={canEdit}
                  onDeleteStamp={onDeleteStamp}
                />
              )}

              {!singlePage && (lastPage > firstPage ? (
                <VisaPage
                  pageNumber={lastPage}
                  stamps={pages[lastPage - 1]}
                  hideExactDates={profile.hideExactDates}
                  isRightPage
                  canEdit={canEdit}
                  onDeleteStamp={onDeleteStamp}
                />
              ) : (
                <div aria-hidden="true" className="border-l border-[var(--rule)] bg-[var(--paper)]" />
              ))}
            </div>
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
  canEdit = false,
  onDeleteStamp,
}: {
  pageNumber: number;
  stamps: Stamp[];
  hideExactDates: boolean;
  isRightPage?: boolean;
  canEdit?: boolean;
  onDeleteStamp?: (stampId: string) => Promise<boolean>;
}) {
  return (
    <div
      className={`passport-visa-page relative flex min-h-[620px] flex-col justify-between bg-[var(--paper)] p-5 sm:p-6 ${
        isRightPage ? "hidden md:flex md:border-l md:border-[var(--line)]" : ""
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
        <h3 className="font-mono-code text-[10px] uppercase tracking-[0.16em] text-[var(--muted)]">
          PAGE {String(pageNumber).padStart(2, "0")}
        </h3>
      </div>

      {stamps.length === 0 ? (
        <div className="flex flex-1 items-center justify-center text-center">
          <p className="font-mono-code text-xs uppercase tracking-[0.12em] text-[var(--ink-soft)]">
            Blank visa page — waiting for your next border crossing
          </p>
        </div>
      ) : (
        <ul aria-label={`Stamps on page ${pageNumber}`} role="list" className={`passport-ink-layout passport-ink-layout-${pageNumber % 2}`}>
          {stamps.map((stamp, index) => (
            <li key={stamp.id} className={`passport-ink-position passport-ink-position-${index}`}>
              <div className="relative inline-block">
                <StampVisual stamp={stamp} appearance="ink" hideExactDates={hideExactDates} />
                {canEdit && onDeleteStamp ? <DeleteStampButton stamp={stamp} onDelete={onDeleteStamp} /> : null}
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="border-t border-dashed border-[var(--line)] pt-2 text-center">
        <span className="font-mono-code text-[9.5px] uppercase tracking-[0.18em] text-[var(--ink-soft)]">
          TRAVEL MEMORIES · PASSPORT BOOKLET
        </span>
      </div>
    </div>
  );
}

function DeleteStampButton({ stamp, onDelete }: { stamp: Stamp; onDelete: (stampId: string) => Promise<boolean> }) {
  return (
    <button
      type="button"
      aria-label={`Delete ${stamp.countryCode} stamp`}
      title="Delete stamp"
      onClick={() => {
        if (window.confirm(`Delete this ${stamp.countryCode} stamp? The visited country will remain in your passport.`)) {
          void onDelete(stamp.id);
        }
      }}
      className={`${focusRing} absolute right-1 top-1 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--rule)] bg-[var(--paper)] text-[var(--ink)] shadow-sm hover:text-[var(--coral)]`}
    >
      <Trash2 className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}
