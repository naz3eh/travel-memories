"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { AlertTriangle, Check, Crop, Eraser, RotateCcw, RotateCw, ScanLine, ShieldAlert, Upload, X } from "lucide-react";
import { COUNTRIES } from "@/lib/countries";
import { decodeStampPhoto, readStampPhoto, STAMP_PHOTO_ACCEPT, STAMP_PHOTO_READ_ERROR, validateStampPhoto } from "@/lib/stamp-intake";
import {
  mergeDetectedRedactions,
  processStampImageInBrowser,
  rotateStampRect,
  suggestMrzZonesInBrowser,
  type RedactionMode,
  type RedactionRegion,
  type StampRect,
} from "@/lib/stamp-privacy";
import type { Stamp } from "@/lib/types";

interface StampUploadStudioProps {
  returnFocusTo?: HTMLElement | null;
  defaultCountryCode?: string;
  accountEnabled?: boolean;
  onSave: (stamp: Omit<Stamp, "id">) => boolean | Promise<boolean>;
  onClose: () => void;
}

type Point = { x: number; y: number };
type Gesture = { pointerId: number; start: Point } & (
  | { kind: "crop" | "redact" }
  | { kind: "move-crop"; crop: StampRect }
);
type ProcessedStamp = Awaited<ReturnType<typeof processStampImageInBrowser>>;

function rectFromGesture(gesture: Gesture, point: Point): StampRect {
  const { start } = gesture;
  if (gesture.kind === "move-crop") {
    const { crop } = gesture;
    return {
      ...crop,
      x: Math.max(0, Math.min(1 - crop.width, crop.x + point.x - start.x)),
      y: Math.max(0, Math.min(1 - crop.height, crop.y + point.y - start.y)),
    };
  }
  return {
    x: Math.min(start.x, point.x),
    y: Math.min(start.y, point.y),
    width: Math.abs(point.x - start.x),
    height: Math.abs(point.y - start.y),
  };
}

const rectStyle = ({ x, y, width, height }: StampRect) => ({
  left: `${x * 100}%`,
  top: `${y * 100}%`,
  width: `${width * 100}%`,
  height: `${height * 100}%`,
});

export function StampUploadStudio({
  returnFocusTo,
  defaultCountryCode = "JP",
  accountEnabled = false,
  onSave,
  onClose,
}: StampUploadStudioProps) {
  const [sourceImage, setSourceImage] = useState<HTMLImageElement | null>(null);
  const [editorPreview, setEditorPreview] = useState<ProcessedStamp | null>(null);
  const [review, setReview] = useState<ProcessedStamp | null>(null);
  const [rotationDeg, setRotationDeg] = useState(0);
  const [cleanBg, setCleanBg] = useState(false);
  const [redactionMode, setRedactionMode] = useState<RedactionMode>("mosaic");
  const [regions, setRegions] = useState<RedactionRegion[]>([]);
  const [crop, setCrop] = useState<StampRect>();
  const [tool, setTool] = useState<"crop" | "redact">("redact");
  const [draft, setDraft] = useState<{ tool: "crop" | "redact"; rect: StampRect } | null>(null);

  const [countryCode, setCountryCode] = useState(defaultCountryCode);
  const [direction, setDirection] = useState<"entry" | "exit" | "both">("entry");
  const [portOfEntry, setPortOfEntry] = useState("NRT");
  const [stampedDate, setStampedDate] = useState("");
  const stampDateId = useId();
  const countryId = useId();
  const directionId = useId();
  const portId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [privacyConfirmed, setPrivacyConfirmed] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [preparingReview, setPreparingReview] = useState(false);
  const [loadingPhoto, setLoadingPhoto] = useState(false);
  const [intakeError, setIntakeError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const imgRef = useRef<HTMLImageElement | null>(null);
  const gestureRef = useRef<Gesture | null>(null);
  const loadRequest = useRef(0);

  const invalidateReview = () => {
    setReview(null);
    setPrivacyConfirmed(false);
    setSaveError(null);
  };

  const startEditing = (photo: HTMLImageElement, note: string) => {
    if (sourceImage) setStampedDate("");
    setSourceImage(photo);
    setEditorPreview(null);
    setRegions([]);
    setCrop(undefined);
    setDraft(null);
    gestureRef.current = null;
    setTool("redact");
    setRotationDeg(0);
    invalidateReview();
    setStatusNote(note);
  };

  useEffect(() => {
    if (!sourceImage) return;
    let current = true;
    void processStampImageInBrowser(sourceImage, {
      rotationDeg,
      removeBackground: cleanBg,
      redactions: regions,
      redactionMode,
    }).then((processed) => {
      if (current) setEditorPreview(processed);
    }).catch(() => {
      if (current) setStatusNote("Could not prepare the editor preview.");
    });
    return () => { current = false; };
  }, [sourceImage, rotationDeg, cleanBg, regions, redactionMode]);

  const loadPhotoDraft = async (
    readPhoto: () => Promise<HTMLImageElement>,
    onLoaded: (photo: HTMLImageElement) => void,
    validationError: string | null = null,
  ) => {
    const request = ++loadRequest.current;
    setIntakeError(validationError);
    setLoadingPhoto(!validationError);
    if (validationError) return;
    try {
      const photo = await readPhoto();
      if (request === loadRequest.current) onLoaded(photo);
    } catch {
      if (request === loadRequest.current) setIntakeError(STAMP_PHOTO_READ_ERROR);
    } finally {
      if (request === loadRequest.current) setLoadingPhoto(false);
    }
  };

  const loadPhoto = (file: File) => loadPhotoDraft(
    () => readStampPhoto(file),
    (photo) => startEditing(photo, "Loaded photo. Drag on the stamp to redact any passport numbers or MRZ lines."),
    validateStampPhoto(file),
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) void loadPhoto(file);
  };

  const loadSample = () => loadPhotoDraft(
    () => decodeStampPhoto("/assets/samples/brazil-original.png"),
    (photo) => {
      startEditing(photo, "Loaded sample stamp. Try 'Suggest MRZ' or drag to draw redaction boxes.");
      setCountryCode("BR");
      setPortOfEntry("GRU");
    },
  );

  const handleRotate = (deltaDeg: -90 | 90) => {
    if (!editorPreview || gestureRef.current) return;
    setEditorPreview(null);
    setRotationDeg((degrees) => (degrees + deltaDeg + 360) % 360);
    setRegions((prev) => prev.map((region) => rotateStampRect(region, deltaDeg)));
    setCrop((prev) => prev ? rotateStampRect(prev, deltaDeg) : undefined);
    invalidateReview();
    setStatusNote("Photo rotated. Crop and redactions moved with it.");
  };

  const handleAutoDetectMrz = () => {
    if (!sourceImage || gestureRef.current) return;
    try {
      const detected = suggestMrzZonesInBrowser(sourceImage, rotationDeg);
      if (detected.length > 0) {
        setRegions((prev) => mergeDetectedRedactions(prev, detected));
        invalidateReview();
        setStatusNote("Possible MRZ marked. Check the whole photo and redact any missed private details.");
      } else {
        setStatusNote("No MRZ suggested. Check the whole photo and redact any private details manually.");
      }
    } catch {
      setStatusNote("Couldn't suggest an MRZ. Check the whole photo and redact any private details manually.");
    }
  };

  const getNormalizedPoint = (e: React.PointerEvent<HTMLDivElement>): Point | null => {
    const rect = imgRef.current?.getBoundingClientRect();
    if (!rect?.width || !rect.height) return null;
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    };
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || gestureRef.current || !editorPreview) return;
    const start = getNormalizedPoint(e);
    if (!start) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    gestureRef.current = tool === "crop" && crop &&
      start.x >= crop.x && start.x <= crop.x + crop.width &&
      start.y >= crop.y && start.y <= crop.y + crop.height
      ? { pointerId: e.pointerId, start, kind: "move-crop", crop }
      : { pointerId: e.pointerId, start, kind: tool };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const gesture = gestureRef.current;
    if (gesture?.pointerId !== e.pointerId) return;
    const point = getNormalizedPoint(e);
    if (!point) return;
    setDraft({ tool: gesture.kind === "redact" ? "redact" : "crop", rect: rectFromGesture(gesture, point) });
  };

  const cancelPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    if (gestureRef.current?.pointerId === e.pointerId) {
      gestureRef.current = null;
      setDraft(null);
    }
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const gesture = gestureRef.current;
    if (gesture?.pointerId !== e.pointerId) return;
    cancelPointer(e);
    const point = getNormalizedPoint(e);
    if (!point) return;
    const next = rectFromGesture(gesture, point);
    if (next.width <= 0.015 || next.height <= 0.015) return;
    if (gesture.kind === "redact") {
      const region = { id: `red-${Date.now()}`, ...next };
      setRegions((prev) => [...prev, region]);
    } else {
      if (gesture.kind === "move-crop" && next.x === gesture.crop.x && next.y === gesture.crop.y) return;
      setCrop(next);
    }
    invalidateReview();
  };

  useEffect(() => {
    const dialog = dialogRef.current;
    const opener = returnFocusTo ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    dialog?.showModal();
    closeRef.current?.focus();
    return () => {
      dialog?.close();
      if (opener?.isConnected) {
        opener.focus({ preventScroll: true });
        opener.scrollIntoView({ block: "nearest", behavior: "instant" });
        // Saving also changes the booklet page. Reveal the restored opener
        // after that layout settles, but never move someone who already tabbed on.
        requestAnimationFrame(() => {
          if (opener.isConnected && document.activeElement === opener) {
            opener.scrollIntoView({ block: "nearest", behavior: "instant" });
          }
        });
      }
    };
  }, []);

  const handleReview = async () => {
    if (!stampedDate || loadingPhoto || !sourceImage || !editorPreview || gestureRef.current || preparingReview) return;
    invalidateReview();
    setPreparingReview(true);
    try {
      const processed = await processStampImageInBrowser(sourceImage, {
        rotationDeg,
        crop,
        removeBackground: cleanBg,
        redactions: regions,
        redactionMode,
      });
      setReview(processed);
    } catch {
      setStatusNote("Could not prepare the safe copy. Try a different crop.");
    } finally {
      setPreparingReview(false);
    }
  };

  const handleSave = async () => {
    if (!stampedDate || !review || !privacyConfirmed || saving) return;
    setSaveError(null);
    setSaving(true);
    try {
      const saved = await onSave({
        countryCode,
        kind: "real",
        direction,
        portOfEntry: portOfEntry.trim().toUpperCase() || countryCode,
        stampedDate,
        yearOnly: Number(stampedDate.split("-")[0]),
        redactedImageUrl: review.dataUrl,
      });
      if (!saved) {
        setSaveError(accountEnabled
          ? "We couldn't save this stamp to your account. Your edits are still here; try again."
          : "This browser couldn't store the stamp. Free up browser storage and try again. Your edits are still here.");
        return;
      }
      onClose();
    } catch {
      setSaveError("We couldn't save this stamp. Your edits are still here; try again.");
    } finally {
      setSaving(false);
    }
  };

  const visibleCrop = draft?.tool === "crop" ? draft.rect : crop;
  const focusBoundary = (edge: "first" | "last") => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const controls = [...dialog.querySelectorAll<HTMLElement>(
      'button, input, select, textarea, a[href], [tabindex]',
    )].filter((node) => !node.hasAttribute("data-focus-guard") && node.tabIndex >= 0 &&
      !node.matches(":disabled") && node.getClientRects().length && getComputedStyle(node).visibility !== "hidden");
    (edge === "first" ? controls[0] : controls.at(-1))?.focus();
  };
  const photoPicker = (
    <label className="cursor-pointer rounded-full bg-[var(--coral)] px-4 py-2 text-xs font-semibold text-[#FCF8F2] focus-within:ring-2 focus-within:ring-[var(--ink)]">
      {sourceImage || intakeError || loadingPhoto ? "Replace photo" : "Choose photo"}
      <input
        type="file"
        accept={STAMP_PHOTO_ACCEPT}
        onChange={handleFileChange}
        className="sr-only"
      />
    </label>
  );

  return (
    <dialog
      ref={dialogRef}
      className="fixed inset-0 m-auto max-h-[92vh] w-[calc(100%-2rem)] max-w-4xl overflow-y-auto overscroll-contain rounded-3xl border border-[var(--line)] bg-[var(--paper)] p-5 text-[var(--ink)] shadow-2xl backdrop:bg-[#202D48]/65 backdrop:backdrop-blur-sm sm:p-7"
      aria-modal="true"
      aria-label="Upload real immigration stamp"
      onCancel={(event) => { event.preventDefault(); if (!saving) onClose(); }}
    >
        {/* Wrap only after native controls finish their own Tab sequence,
            including the month/day/year segments of a date input. */}
        <span tabIndex={0} data-focus-guard className="sr-only" onFocus={() => focusBoundary("last")} />
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-mono-code text-[11px] uppercase tracking-[0.14em] text-[var(--coral)]">
              REAL STAMP PRIVACY STUDIO
            </p>
            <h2 className="font-display text-2xl text-[var(--ink)] sm:text-3xl">
              Upload an immigration stamp
            </h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close studio"
            className="rounded-full border border-[var(--line)] p-2 text-[var(--ink)] hover:bg-[var(--paper-warm)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mandatory Privacy Warning */}
        <div className="mt-4 flex items-start gap-3 rounded-2xl border border-[var(--coral)]/40 bg-[var(--coral)]/10 p-3.5 text-sm text-[var(--ink)]">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[var(--coral)]" />
          <p>
            <strong>Protect your passport:</strong> Never upload your photo/bio page, full name,
            passport number, or machine-readable zone (MRZ). Draw boxes below to permanently bake pixel
            redaction into the image. EXIF and GPS metadata are stripped automatically before saving.
          </p>
        </div>

        <div className="mt-5 grid gap-6 lg:grid-cols-12">
          {/* Left: Interactive Canvas Editor */}
          <div className="space-y-3 lg:col-span-7">
            {review ? (
              <div className="space-y-3">
                <div>
                  <h3 className="font-display text-xl text-[var(--ink)]">Review safe copy</h3>
                  <p className="text-xs text-[var(--ink-soft)]">
                    This is the exact photo your booklet will use. Check that all private details are cropped out or redacted.
                  </p>
                </div>
                <div className="flex justify-center rounded-2xl border border-[var(--line)] bg-[var(--paper-warm)] p-2">
                  <img
                    src={review.dataUrl}
                    alt="Safe stamp copy for review"
                    width={review.width}
                    height={review.height}
                    className="block h-auto max-h-[400px] w-auto max-w-full object-contain"
                  />
                </div>
                <button
                  type="button"
                  onClick={invalidateReview}
                  className="font-mono-code rounded-full border border-[var(--line)] px-3 py-1.5 text-[11px] uppercase text-[var(--ink)]"
                >
                  Back to editing
                </button>
              </div>
            ) : !sourceImage ? (
              <div
                className="flex min-h-[300px] flex-col items-center justify-center gap-4 rounded-2xl border-2 border-dashed border-[var(--line)] bg-[var(--paper-warm)] p-6 text-center"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const file = e.dataTransfer.files[0];
                  if (file) void loadPhoto(file);
                }}
              >
                <Upload className="h-8 w-8 text-[var(--coral)]" />
                <div>
                  <p className="font-semibold text-[var(--ink)]">
                    Drop a passport stamp photo or pick a file
                  </p>
                  <p className="mt-1 text-xs text-[var(--ink-soft)]">
                    Processed 100% in your browser first. Original EXIF never leaves your device.
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-2">
                  {photoPicker}
                  <button
                    type="button"
                    onClick={loadSample}
                    className="font-mono-code rounded-full border border-[var(--line)] bg-[var(--paper)] px-4 py-2 text-[11px] uppercase tracking-[0.1em] text-[var(--ink)]"
                  >
                    Try sample stamp
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="flex min-h-[290px] items-center justify-center overflow-hidden rounded-2xl border border-[var(--line)] bg-[#202D48]/5 p-2">
                  {editorPreview ? (
                    <div
                      onPointerDown={onPointerDown}
                      onPointerMove={onPointerMove}
                      onPointerUp={onPointerUp}
                      onPointerCancel={cancelPointer}
                      onLostPointerCapture={cancelPointer}
                      className="relative inline-block max-w-full touch-none cursor-crosshair select-none overflow-hidden leading-none"
                    >
                      <img
                        ref={imgRef}
                        src={editorPreview.dataUrl}
                        alt="Stamp editor preview"
                        width={editorPreview.width}
                        height={editorPreview.height}
                        draggable={false}
                        className="block h-auto max-h-[340px] w-auto max-w-full"
                      />
                      {visibleCrop ? (
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute border-2 border-dashed border-[var(--paper)] shadow-[0_0_0_100vmax_#202D4866]"
                          style={rectStyle(visibleCrop)}
                        />
                      ) : null}
                      {regions.map((region) => (
                        <div
                          key={region.id}
                          aria-hidden="true"
                          className="pointer-events-none absolute border-2 border-[var(--coral)]"
                          style={rectStyle(region)}
                        />
                      ))}
                      {draft?.tool === "redact" ? (
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute border-2 border-dashed border-[var(--coral)]"
                          style={rectStyle(draft.rect)}
                        />
                      ) : null}
                    </div>
                  ) : null}
                </div>

                {/* Editor toolbar */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    aria-pressed={tool === "crop"}
                    onClick={() => setTool("crop")}
                    disabled={!editorPreview}
                    className="font-mono-code inline-flex items-center gap-1 rounded-full border border-[var(--line)] px-3 py-1.5 text-[11px] uppercase text-[var(--ink)] aria-pressed:bg-[var(--ink)] aria-pressed:text-[var(--paper)]"
                  >
                    <Crop className="h-3.5 w-3.5" /> Crop
                  </button>
                  <button
                    type="button"
                    aria-pressed={tool === "redact"}
                    onClick={() => setTool("redact")}
                    disabled={!editorPreview}
                    className="font-mono-code rounded-full border border-[var(--line)] px-3 py-1.5 text-[11px] uppercase text-[var(--ink)] aria-pressed:bg-[var(--ink)] aria-pressed:text-[var(--paper)]"
                  >
                    Redact
                  </button>
                  {crop ? (
                    <button
                      type="button"
                      onClick={() => {
                        if (gestureRef.current) return;
                        setCrop(undefined);
                        invalidateReview();
                      }}
                      className="font-mono-code rounded-full border border-[var(--line)] px-3 py-1.5 text-[11px] uppercase text-[var(--ink)]"
                    >
                      Reset crop
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => handleRotate(-90)}
                    disabled={!editorPreview}
                    className="font-mono-code inline-flex items-center gap-1 rounded-full border border-[var(--line)] px-3 py-1.5 text-[11px] uppercase text-[var(--ink)]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> -90°
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRotate(90)}
                    disabled={!editorPreview}
                    className="font-mono-code inline-flex items-center gap-1 rounded-full border border-[var(--line)] px-3 py-1.5 text-[11px] uppercase text-[var(--ink)]"
                  >
                    <RotateCw className="h-3.5 w-3.5" /> +90°
                  </button>
                  <button
                    type="button"
                    onClick={handleAutoDetectMrz}
                    disabled={!editorPreview}
                    className="font-mono-code inline-flex items-center gap-1 rounded-full border border-[var(--coral)]/50 bg-[var(--coral)]/10 px-3 py-1.5 text-[11px] uppercase text-[var(--coral)]"
                  >
                    <ScanLine className="h-3.5 w-3.5" /> Suggest MRZ
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRedactionMode((m) => (m === "mosaic" ? "solid" : "mosaic"));
                      invalidateReview();
                    }}
                    className="font-mono-code rounded-full border border-[var(--line)] px-3 py-1.5 text-[11px] uppercase text-[var(--ink)]"
                  >
                    Style: {redactionMode}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRegions([]);
                      invalidateReview();
                    }}
                    disabled={regions.length === 0}
                    className="font-mono-code inline-flex items-center gap-1 rounded-full border border-[var(--line)] px-3 py-1.5 text-[11px] uppercase text-[var(--ink-soft)] disabled:opacity-40"
                  >
                    <Eraser className="h-3.5 w-3.5" /> Clear ({regions.length})
                  </button>
                </div>

                <label className="flex items-center gap-2 text-xs text-[var(--ink-soft)]">
                  <input
                    type="checkbox"
                    checked={cleanBg}
                    onChange={(e) => {
                      setCleanBg(e.target.checked);
                      invalidateReview();
                    }}
                    className="accent-[var(--coral)]"
                  />
                  Optional background paper cleanup (brightens uneven page shadows)
                </label>

                {tool === "crop" ? (
                  <p className="text-xs text-[var(--ink-soft)]">Drag to draw a crop. Drag inside it to move it.</p>
                ) : null}
                {statusNote ? <p role="status" className="text-xs text-[var(--ink-soft)]">{statusNote}</p> : null}
                <div className="flex">{photoPicker}</div>
              </>
            )}
            {loadingPhoto ? <p role="status" className="text-xs text-[var(--ink-soft)]">Opening photo…</p> : null}
            {intakeError ? <p role="alert" className="text-sm text-[var(--coral)]">{intakeError}</p> : null}
          </div>

          {/* Right: Metadata & Privacy Attestation */}
          <div className="space-y-4 lg:col-span-5">
            <div>
              <label htmlFor={countryId} className="font-mono-code block text-[11px] uppercase tracking-[0.12em] text-[var(--ink-soft)]">
                Country
              </label>
              <select
                id={countryId}
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[var(--line)] bg-[var(--paper-warm)] px-3 py-2.5 text-sm text-[var(--ink)]"
              >
                {COUNTRIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.flag} {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor={directionId} className="font-mono-code block text-[11px] uppercase tracking-[0.12em] text-[var(--ink-soft)]">
                  Direction
                </label>
                <select
                  id={directionId}
                  value={direction}
                  onChange={(e) => setDirection(e.target.value as "entry" | "exit" | "both")}
                  className="mt-1 w-full rounded-xl border border-[var(--line)] bg-[var(--paper-warm)] px-3 py-2.5 text-sm text-[var(--ink)]"
                >
                  <option value="entry">Entry</option>
                  <option value="exit">Exit</option>
                  <option value="both">Entry &amp; Exit</option>
                </select>
              </div>
              <div>
                <label htmlFor={portId} className="font-mono-code block text-[11px] uppercase tracking-[0.12em] text-[var(--ink-soft)]">
                  Port / Airport
                </label>
                <input
                  id={portId}
                  type="text"
                  value={portOfEntry}
                  onChange={(e) => setPortOfEntry(e.target.value)}
                  placeholder="NRT / KEF"
                  maxLength={12}
                  className="font-mono-code mt-1 w-full rounded-xl border border-[var(--line)] bg-[var(--paper-warm)] px-3 py-2.5 text-sm uppercase text-[var(--ink)]"
                />
              </div>
            </div>

            <div>
              <label htmlFor={stampDateId} className="font-mono-code block text-[11px] uppercase tracking-[0.12em] text-[var(--ink-soft)]">
                Stamp Date (required)
              </label>
              <input
                id={stampDateId}
                type="date"
                required
                aria-describedby={!stampedDate ? `${stampDateId}-hint` : undefined}
                value={stampedDate}
                onChange={(e) => setStampedDate(e.target.value)}
                className="font-mono-code mt-1 w-full rounded-xl border border-[var(--line)] bg-[var(--paper-warm)] px-3 py-2.5 text-sm text-[var(--ink)]"
              />
              {!stampedDate ? (
                <p id={`${stampDateId}-hint`} className="mt-1 text-xs text-[var(--ink-soft)]">
                  Enter the date shown on the stamp.
                </p>
              ) : null}
            </div>

            {review ? (
              <>
                <label className="flex items-start gap-2.5 rounded-2xl border border-[var(--line)] bg-[var(--paper-warm)] p-3 text-xs text-[var(--ink)]">
                  <input
                    type="checkbox"
                    checked={privacyConfirmed}
                    onChange={(e) => setPrivacyConfirmed(e.target.checked)}
                    className="mt-0.5 accent-[var(--coral)]"
                  />
                  <span>
                    I confirmed no passport number, full name, photo page, or MRZ is visible in this safe copy.
                  </span>
                </label>
                {!privacyConfirmed ? (
                  <p className="flex items-center gap-1.5 text-xs text-[var(--coral)]">
                    <AlertTriangle className="h-3.5 w-3.5" /> Check the privacy box to save this copy.
                  </p>
                ) : null}
              </>
            ) : null}

            {saveError ? <p role="alert" className="text-sm text-[var(--coral)]">{saveError}</p> : null}

            <button
              type="button"
              disabled={saving || !stampedDate || loadingPhoto || (review ? !privacyConfirmed : Boolean(!editorPreview || preparingReview || draft))}
              onClick={review ? handleSave : handleReview}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[var(--coral)] px-5 py-3 text-sm font-semibold text-[#FCF8F2] transition-colors hover:bg-[var(--coral-deep)] disabled:opacity-45"
            >
              {review ? <Check className="h-4 w-4" /> : <ShieldAlert className="h-4 w-4" />}
              {saving ? "Saving stamp…" : review ? "Slam real stamp into passport" : preparingReview ? "Preparing safe copy..." : "Review safe copy"}
            </button>
          </div>
        </div>
        <span tabIndex={0} data-focus-guard className="sr-only" onFocus={() => focusBoundary("first")} />
    </dialog>
  );
}
