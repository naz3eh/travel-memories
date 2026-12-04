"use client";

import { useRef, useState } from "react";
import { ImagePlus, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  MEMORY_PHOTO_ACCEPT, MEMORY_PHOTO_FORMAT_ERROR, MemoryPhotoError, memoryPhotoSrc, processMemoryPhoto, validateMemoryPhoto,
} from "@/lib/memory-photo";

/**
 * Drop zone / chooser for a memory photo with preview, Change, Remove and an
 * optional crop to the card frame. `value` is the photo to save (a processed data
 * URL for a new pick, or the existing stored value); `onBusyChange` lets the form
 * hold Save until processing finishes so a pick is never lost.
 */
export function MemoryPhotoField({ id, value, onChange, onBusyChange }: {
  id: string;
  value: string | undefined;
  onChange: (value: string | undefined) => void;
  onBusyChange: (busy: boolean) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [crop, setCrop] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const request = useRef(0);
  const preview = memoryPhotoSrc(value);

  const process = async (next: File, cropToCard: boolean) => {
    const current = ++request.current;
    setBusy(true);
    onBusyChange(true);
    setError(null);
    try {
      const photo = await processMemoryPhoto(next, { crop: cropToCard });
      if (current === request.current) onChange(photo.dataUrl);
    } catch (cause) {
      if (current === request.current) setError(cause instanceof MemoryPhotoError ? cause.message : MEMORY_PHOTO_FORMAT_ERROR);
    } finally {
      if (current === request.current) {
        setBusy(false);
        onBusyChange(false);
      }
    }
  };

  const pick = (next: File | undefined) => {
    if (!next) return;
    const invalid = validateMemoryPhoto(next);
    if (invalid) { setError(invalid); return; }
    setFile(next);
    void process(next, crop);
  };

  const fileInput = <input ref={input} id={id} type="file" accept={MEMORY_PHOTO_ACCEPT} className="sr-only"
    aria-describedby={`${id}-hint${error ? ` ${id}-error` : ""}`}
    onChange={(event) => { pick(event.target.files?.[0]); event.target.value = ""; }} />;

  return <div className="mt-1 space-y-2">
    {preview ? (
      <div className="space-y-2">
        <div className="relative aspect-[16/10] overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--paper-warm)]">
          <img src={preview} alt="Selected memory photo" className={`h-full w-full ${crop || !file ? "object-cover" : "object-contain"}`} />
          {busy ? <span role="status" className="absolute inset-0 flex items-center justify-center gap-2 bg-[var(--paper)]/70 text-xs text-[var(--ink)]">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Preparing photo…
          </span> : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="mono" size="sm" disabled={busy} onClick={() => input.current?.click()}>Change</Button>
          <Button type="button" variant="mono" size="sm" disabled={busy}
            onClick={() => { request.current++; setFile(null); setError(null); onChange(undefined); }}>Remove</Button>
          {file ? <label className="ml-auto inline-flex min-h-11 items-center gap-2 text-xs text-[var(--ink-soft)]">
            <input type="checkbox" checked={crop} disabled={busy} className="size-4 accent-[var(--coral)]"
              onChange={(event) => { setCrop(event.target.checked); void process(file, event.target.checked); }} />
            Crop to card
          </label> : null}
        </div>
        {fileInput}
      </div>
    ) : (
      <label htmlFor={id}
        onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => { event.preventDefault(); setDragging(false); pick(event.dataTransfer.files?.[0]); }}
        className={`flex min-h-32 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed px-4 py-5 text-center focus-within:outline-2 focus-within:outline-offset-[5px] focus-within:outline-[var(--ring)] ${
          dragging ? "border-[var(--coral)] bg-[var(--paper-warm)]" : "border-[var(--rule)] bg-[var(--paper-warm)]/60"}`}>
        {busy ? <span role="status" className="inline-flex items-center gap-2 text-sm text-[var(--ink)]">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Preparing photo…
        </span> : <>
          <ImagePlus className="h-5 w-5 text-[var(--coral)]" aria-hidden="true" />
          <span className="text-sm font-semibold text-[var(--ink)]">Drop a photo or tap to choose</span>
        </>}
        <span id={`${id}-hint`} className="text-xs text-[var(--ink-soft)]">JPEG, PNG, WebP or HEIC · up to 15 MB · location data removed</span>
        {fileInput}
      </label>
    )}
    {error ? <p id={`${id}-error`} role="alert" className="text-xs text-[var(--coral-deep)]">{error}</p> : null}
  </div>;
}
