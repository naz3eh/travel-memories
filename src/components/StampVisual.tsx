"use client";

import React, { useMemo } from "react";
import { CountryFlag } from "@/components/CountryFlag";
import { Check } from "lucide-react";
import { generateOriginalStampSvg } from "@/lib/generated-stamps";
import { getCountryByCode } from "@/lib/countries";
import type { Stamp } from "@/lib/types";

interface StampVisualProps {
  stamp: Stamp;
  size?: "sm" | "md" | "lg";
  hideExactDates?: boolean;
  appearance?: "card" | "ink";
}

export function StampVisual({ stamp, size = "md", hideExactDates = false, appearance = "card" }: StampVisualProps) {
  const country = getCountryByCode(stamp.countryCode);

  const generatedSvgUri = useMemo(() => {
    if (stamp.kind === "real" && stamp.redactedImageUrl) return null;
    const svg = generateOriginalStampSvg({
      countryCode: stamp.countryCode,
      portOfEntry: stamp.portOfEntry,
      date: hideExactDates ? undefined : stamp.stampedDate,
      yearOnly: stamp.yearOnly,
      direction: stamp.direction,
      inkColor: stamp.inkColor,
    });
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }, [stamp, hideExactDates]);

  const boxSize =
    size === "sm" ? "h-28 w-28" : size === "lg" ? "h-44 w-44" : "h-36 w-36";

  const src =
    stamp.kind === "real" && stamp.redactedImageUrl
      ? stamp.redactedImageUrl
      : generatedSvgUri || "/assets/stamps/01-japan.svg";
  const direction = stamp.direction === "both" ? "entry and exit" : stamp.direction;

  if (appearance === "ink") return <div className="passport-inked-stamp">
    <img src={src} loading="lazy" decoding="async"
      alt={`${country?.name ?? stamp.countryCode} ${stamp.kind === "real" ? "real immigration" : "illustrated"} ${direction} stamp`}
      className="passport-inked-image" />
    {stamp.kind === "real" && stamp.inkVerified ? <span className="passport-ink-mark" role="img" aria-label="Verified real ink" title="Verified real ink"><Check size={15} aria-hidden="true" /></span> : null}
    {stamp.kind === "generated" ? <span className="passport-ink-caption">Illustrated</span> : null}
    <span className="sr-only">{stamp.portOfEntry} · {hideExactDates ? stamp.yearOnly || stamp.stampedDate?.slice(0, 4) || "Date hidden" : stamp.stampedDate || stamp.yearOnly || "Date not recorded"}</span>
  </div>;

  return (
    <div className="group relative flex min-w-0 max-w-full flex-col items-center gap-2">
      <div
        className={`relative flex ${boxSize} max-w-full items-center justify-center overflow-hidden rounded-2xl border border-[var(--rule)] bg-[var(--paper)] p-2 shadow-sm transition-transform duration-200 motion-safe:group-hover:-rotate-1 motion-safe:group-hover:scale-[1.03]`}
      >
        <img
          decoding="async"
          src={src}
          loading="lazy"
          alt={`${country?.name ?? stamp.countryCode} ${stamp.kind === "real" ? "real immigration" : "illustrated"} ${direction} stamp`}
          className="h-full w-full object-contain"
        />
        {stamp.kind === "generated" ? (
          <span className="font-mono-code absolute right-1.5 top-1.5 rounded-full bg-[var(--paper-warm)] px-1.5 py-0.5 text-[9px] uppercase tracking-[0.08em] text-[var(--ink-soft)] border border-[var(--line)]">
            Illustrated
          </span>
        ) : null}
      </div>
      <div className="text-center">
        <p className="inline-flex items-center justify-center gap-1 text-sm font-semibold text-[var(--ink)]">
          {country ? <><CountryFlag code={country.code} /> {country.name}</> : stamp.countryCode}
          {stamp.kind === "real" && stamp.inkVerified ? <span role="img" aria-label="Verified real ink" title="Verified real ink"><Check size={14} aria-hidden="true" /></span> : null}
        </p>
        {stamp.kind === "real" && !stamp.inkVerified ? <p className="font-mono-code text-[9px] text-[var(--ink-soft)]">Real ink</p> : null}
        <p className="font-mono-code text-[11px] uppercase tracking-[0.08em] text-[var(--ink-soft)]">
          {stamp.portOfEntry ? `${stamp.portOfEntry} · ` : ""}
          {hideExactDates
            ? stamp.yearOnly || (stamp.stampedDate ? stamp.stampedDate.slice(0, 4) : "—")
            : stamp.stampedDate || stamp.yearOnly || "—"}
        </p>
      </div>
    </div>
  );
}
