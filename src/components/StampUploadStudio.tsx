"use client";

import React, { useEffect, useRef, useState } from "react";
import { AlertTriangle, Check, Eraser, RotateCcw, RotateCw, ScanLine, ShieldAlert, Upload, X } from "lucide-react";
import { COUNTRIES } from "@/lib/countries";
import {
  detectMrzZonesFromPixels,
  processStampImageInBrowser,
  type RedactionMode,
  type RedactionRegion,
} from "@/lib/stamp-privacy";
import type { Stamp } from "@/lib/types";

interface StampUploadStudioProps {
  defaultCountryCode?: string;
  onSave: (stamp: Omit<Stamp, "id">) => void;
  onClose: () => void;
}

export function StampUploadStudio({
  defaultCountryCode = "JP",
  onSave,
  onClose,
}: StampUploadStudioProps) {
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [rotationDeg, setRotationDeg] = useState(0);
  const [cleanBg, setCleanBg] = useState(false);
  const [redactionMode, setRedactionMode] = useState<RedactionMode>("mosaic");
  const [regions, setRegions] = useState<RedactionRegion[]>([]);
  const [drawingStart, setDrawingStart] = useState<{ x: number; y: number } | null>(null);
  const [draftRegion, setDraftRegion] = useState<RedactionRegion | null>(null);

  const [countryCode, setCountryCode] = useState(defaultCountryCode);
  const [direction, setDirection] = useState<"entry" | "exit" | "both">("entry");
  const [portOfEntry, setPortOfEntry] = useState("NRT");
  const [stampedDate, setStampedDate] = useState(new Date().toISOString().slice(0, 10));
  const [privacyConfirmed, setPrivacyConfirmed] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const imgRef = useRef<HTMLImageElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setImageSrc(reader.result);
        setRegions([]);
        setRotationDeg(0);
        setStatusNote("Loaded photo. Drag on the stamp to blur any passport numbers or MRZ lines.");
      }
    };
    reader.readAsDataURL(file);
  };

  const loadSample = () => {
    setImageSrc("/assets/samples/brazil-original.png");
    setCountryCode("BR");
    setPortOfEntry("GRU");
    setRegions([]);
    setRotationDeg(0);
    setStatusNote("Loaded sample passport page. Try 'Auto-detect MRZ' or drag to draw redaction boxes.");
  };

  const handleRotate = (deltaDeg: number) => {
    const img = imgRef.current;
    if (!img || !img.naturalWidth) return;
    const rad = ((deltaDeg % 360) * Math.PI) / 180;
    const swap = Math.abs(deltaDeg) % 180 === 90;
    const canvas = document.createElement("canvas");
    canvas.width = swap ? img.naturalHeight : img.naturalWidth;
    canvas.height = swap ? img.naturalWidth : img.naturalHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate(rad);
    ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
    setImageSrc(canvas.toDataURL("image/png"));
    setRotationDeg(0);
    if (regions.length > 0) {
      setRegions([]);
      setStatusNote("Image rotated — redraw redaction boxes over the rotated image.");
    }
  };

  const handleAutoDetectMrz = () => {
    const img = imgRef.current;
    if (!img || !img.naturalWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(img, 0, 0);
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const detected = detectMrzZonesFromPixels(data.data, canvas.width, canvas.height);
    if (detected.length > 0) {
      setRegions((prev) => [...prev, ...detected]);
      setStatusNote(`Auto-detected ${detected.length} high-contrast text/MRZ band(s) and queued for pixel redaction.`);
    } else {
      setStatusNote("No MRZ band auto-detected — please double-check and drag over any numbers or names manually.");
    }
  };

  const getNormalizedPoint = (e: React.PointerEvent<HTMLDivElement>) => {
    const img = imgRef.current;
    const target = img ?? stageRef.current;
    if (!target) return { x: 0, y: 0 };
    const rect = target.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return { x: 0, y: 0 };
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    };
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!imageSrc) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getNormalizedPoint(e);
    setDrawingStart(pt);
    setDraftRegion({ id: `red-${Date.now()}`, x: pt.x, y: pt.y, width: 0, height: 0 });
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!drawingStart) return;
    const pt = getNormalizedPoint(e);
    setDraftRegion({
      id: `red-${Date.now()}`,
      x: Math.min(drawingStart.x, pt.x),
      y: Math.min(drawingStart.y, pt.y),
      width: Math.abs(pt.x - drawingStart.x),
      height: Math.abs(pt.y - drawingStart.y),
    });
  };

  const onPointerUp = () => {
    if (draftRegion && draftRegion.width > 0.015 && draftRegion.height > 0.015) {
      setRegions((prev) => [...prev, draftRegion]);
    }
    setDrawingStart(null);
    setDraftRegion(null);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const handleSave = async () => {
    if (!imageSrc || !imgRef.current || !privacyConfirmed) return;
    setSaving(true);
    try {
      const effectiveRegions =
        draftRegion && draftRegion.width > 0.015 && draftRegion.height > 0.015
          ? [...regions, draftRegion]
          : regions;
      const processed = await processStampImageInBrowser(imgRef.current, {
        rotationDeg,
        removeBackground: cleanBg,
        redactions: effectiveRegions,
        redactionMode,
      });

      onSave({
        countryCode,
        kind: "real",
        direction,
        portOfEntry: portOfEntry.trim().toUpperCase() || countryCode,
        stampedDate: stampedDate || undefined,
        yearOnly: stampedDate ? Number(stampedDate.slice(0, 4)) : new Date().getFullYear(),
        redactedImageUrl: processed.dataUrl,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#202D48]/65 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Upload real immigration stamp"
    >
      <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-3xl border border-[var(--line)] bg-[var(--paper)] p-5 shadow-2xl sm:p-7">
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
            type="button"
            onClick={onClose}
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
            passport number, or bottom MRZ code. Draw boxes below to permanently bake pixel
            redaction into the image — EXIF &amp; GPS metadata are stripped automatically before saving.
          </p>
        </div>

        <div className="mt-5 grid gap-6 lg:grid-cols-12">
          {/* Left: Interactive Canvas Editor */}
          <div className="space-y-3 lg:col-span-7">
            {!imageSrc ? (
              <div className="flex min-h-[300px] flex-col items-center justify-center gap-4 rounded-2xl border-2 border-dashed border-[var(--line)] bg-[var(--paper-warm)] p-6 text-center">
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
                  <label className="cursor-pointer rounded-full bg-[var(--coral)] px-4 py-2 text-xs font-semibold text-[#FCF8F2] hover:bg-[var(--coral-deep)]">
                    Choose photo
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </label>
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
                  <div
                    ref={stageRef}
                    onPointerDown={onPointerDown}
                    onPointerMove={onPointerMove}
                    onPointerUp={onPointerUp}
                    onPointerCancel={onPointerUp}
                    className="relative inline-block cursor-crosshair select-none leading-none touch-none"
                  >
                    <img
                      ref={imgRef}
                      src={imageSrc}
                      alt="Stamp preview for redaction"
                      crossOrigin="anonymous"
                      draggable={false}
                      className="block max-h-[340px] max-w-full object-contain"
                    />
                    {[...regions, ...(draftRegion ? [draftRegion] : [])].map((r, idx) => (
                      <div
                        key={r.id ?? idx}
                        className="pointer-events-none absolute border-2 border-[var(--coral)]"
                        style={{
                          left: `${r.x * 100}%`,
                          top: `${r.y * 100}%`,
                          width: `${r.width * 100}%`,
                          height: `${r.height * 100}%`,
                          backgroundColor:
                            redactionMode === "solid"
                              ? "rgba(247, 241, 231, 0.96)"
                              : "rgba(32, 45, 72, 0.45)",
                          backdropFilter: redactionMode === "mosaic" ? "blur(6px)" : undefined,
                        }}
                      />
                    ))}
                  </div>
                </div>

                {/* Editor toolbar */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleRotate(-90)}
                    className="font-mono-code inline-flex items-center gap-1 rounded-full border border-[var(--line)] px-3 py-1.5 text-[11px] uppercase text-[var(--ink)]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> -90°
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRotate(90)}
                    className="font-mono-code inline-flex items-center gap-1 rounded-full border border-[var(--line)] px-3 py-1.5 text-[11px] uppercase text-[var(--ink)]"
                  >
                    <RotateCw className="h-3.5 w-3.5" /> +90°
                  </button>
                  <button
                    type="button"
                    onClick={handleAutoDetectMrz}
                    className="font-mono-code inline-flex items-center gap-1 rounded-full border border-[var(--coral)]/50 bg-[var(--coral)]/10 px-3 py-1.5 text-[11px] uppercase text-[var(--coral)]"
                  >
                    <ScanLine className="h-3.5 w-3.5" /> Auto-detect MRZ
                  </button>
                  <button
                    type="button"
                    onClick={() => setRedactionMode((m) => (m === "mosaic" ? "solid" : "mosaic"))}
                    className="font-mono-code rounded-full border border-[var(--line)] px-3 py-1.5 text-[11px] uppercase text-[var(--ink)]"
                  >
                    Style: {redactionMode}
                  </button>
                  <button
                    type="button"
                    onClick={() => setRegions([])}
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
                    onChange={(e) => setCleanBg(e.target.checked)}
                    className="accent-[var(--coral)]"
                  />
                  Optional background paper cleanup (brightens uneven page shadows)
                </label>

                {statusNote ? (
                  <p className="text-xs text-[var(--ink-soft)]">{statusNote}</p>
                ) : null}
              </>
            )}
          </div>

          {/* Right: Metadata & Privacy Attestation */}
          <div className="space-y-4 lg:col-span-5">
            <div>
              <label className="font-mono-code block text-[11px] uppercase tracking-[0.12em] text-[var(--ink-soft)]">
                Country
              </label>
              <select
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
                <label className="font-mono-code block text-[11px] uppercase tracking-[0.12em] text-[var(--ink-soft)]">
                  Direction
                </label>
                <select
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
                <label className="font-mono-code block text-[11px] uppercase tracking-[0.12em] text-[var(--ink-soft)]">
                  Port / Airport
                </label>
                <input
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
              <label className="font-mono-code block text-[11px] uppercase tracking-[0.12em] text-[var(--ink-soft)]">
                Stamp Date
              </label>
              <input
                type="date"
                value={stampedDate}
                onChange={(e) => setStampedDate(e.target.value)}
                className="font-mono-code mt-1 w-full rounded-xl border border-[var(--line)] bg-[var(--paper-warm)] px-3 py-2.5 text-sm text-[var(--ink)]"
              />
            </div>

            <label className="flex items-start gap-2.5 rounded-2xl border border-[var(--line)] bg-[var(--paper-warm)] p-3 text-xs text-[var(--ink)]">
              <input
                type="checkbox"
                checked={privacyConfirmed}
                onChange={(e) => setPrivacyConfirmed(e.target.checked)}
                className="mt-0.5 accent-[var(--coral)]"
              />
              <span>
                I confirmed no passport number, full name, photo page, or MRZ is visible in this stamp crop.
              </span>
            </label>

            {!privacyConfirmed && imageSrc ? (
              <p className="flex items-center gap-1.5 text-xs text-[var(--coral)]">
                <AlertTriangle className="h-3.5 w-3.5" /> Check the privacy box to bake &amp; slam this stamp.
              </p>
            ) : null}

            <button
              type="button"
              disabled={!imageSrc || !privacyConfirmed || saving}
              onClick={handleSave}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[var(--coral)] px-5 py-3 text-sm font-semibold text-[#FCF8F2] transition hover:bg-[var(--coral-deep)] disabled:opacity-45"
            >
              <Check className="h-4 w-4" />
              {saving ? "Stripping EXIF & baking redaction..." : "Slam real stamp into passport"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
