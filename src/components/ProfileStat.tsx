import React from "react";

/** Quiet journal numerals, matching the landing stats rather than a departure board. */
export function ProfileStat({ value, label, sublabel }: {
  value: string | number;
  label: string;
  sublabel?: string;
}) {
  return <div className="flex min-w-0 flex-col gap-2">
    <p className="font-display lining-tabular text-[40px] leading-none tracking-[-0.04em] text-[var(--ink)] sm:text-[48px]">
      {typeof value === "number" ? value.toLocaleString("en-US") : value}
    </p>
    <p className="font-mono-code text-[10px] uppercase tracking-[0.12em] text-[var(--ink-soft)]">{label}</p>
    {sublabel ? <p className="text-xs text-[var(--ink-soft)]">{sublabel}</p> : null}
  </div>;
}
