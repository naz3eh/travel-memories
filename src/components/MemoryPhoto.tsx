"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { getCountryByCode } from "@/lib/countries";
import { isImageDataUrl, memoryDisplaySrc } from "@/lib/memory-photo";
import type { Memory } from "@/lib/types";

/**
 * A memory's photo, or a paper placeholder with its flag and title when there is
 * none (or it fails to load). Fills its sized parent.
 */
export function MemoryPhoto({ memory, profileId, uploading = false, className = "", width = 640, height = 400 }: {
  memory: Pick<Memory, "photoUrl" | "title" | "countryCode">;
  profileId: string;
  /** A save is in flight; shows progress while this photo is still a local data URL. */
  uploading?: boolean;
  className?: string;
  width?: number;
  height?: number;
}) {
  const src = memoryDisplaySrc(memory, profileId);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showPhoto = src && failedSrc !== src;
  const country = getCountryByCode(memory.countryCode);

  return <>
    {showPhoto ? (
      <img src={src} alt={memory.title} width={width} height={height} loading="lazy" decoding="async"
        onError={() => setFailedSrc(src)} className={`h-full w-full object-cover ${className}`} />
    ) : (
      <div role="img" aria-label={`${memory.title}${country ? `, ${country.name}` : ""}`}
        className="paper-cover flex h-full w-full flex-col items-center justify-center gap-3 bg-[var(--paper-warm)] px-6 text-center">
        {country ? <img src={`/assets/flags/v1/${country.code.toLowerCase()}.svg`} alt="" aria-hidden="true"
          width={56} height={42} className="h-10 w-auto rounded-sm shadow-sm" /> : null}
        <p aria-hidden="true" className="font-display line-clamp-2 max-w-[18ch] text-xl leading-snug text-[var(--ink)]">{memory.title}</p>
      </div>
    )}
    {uploading && isImageDataUrl(memory.photoUrl) ? (
      <span role="status" className="font-mono-code absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-[var(--scrim)]/90 px-2.5 py-1 text-[10.5px] uppercase tracking-[0.12em] text-[#FCF8F2]">
        <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" /> Uploading photo
      </span>
    ) : null}
  </>;
}
