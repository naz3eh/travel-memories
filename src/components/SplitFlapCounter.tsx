"use client";

import React, { useEffect, useState } from "react";

interface SplitFlapCounterProps {
  value: string | number;
  label: string;
  sublabel?: string;
}

/**
 * Departure-board (Solari) counter with tactile flip animation.
 * Respects prefers-reduced-motion by rendering the final value immediately.
 */
export function SplitFlapCounter({ value, label, sublabel }: SplitFlapCounterProps) {
  const target = String(value);
  const [display, setDisplay] = useState(target);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setDisplay(target);
      return;
    }

    const numeric = Number(target.replace(/[^0-9.]/g, ""));
    if (Number.isNaN(numeric) || numeric === 0) {
      setDisplay(target);
      return;
    }

    let step = 0;
    const totalSteps = 8;
    const suffix = target.replace(/[0-9.,]/g, "");
    const isDecimal = target.includes(".");
    const hasComma = target.includes(",");

    const timer = window.setInterval(() => {
      step += 1;
      if (step >= totalSteps) {
        setDisplay(target);
        window.clearInterval(timer);
        return;
      }
      const progress = step / totalSteps;
      const current = numeric * (0.35 + 0.65 * progress);
      const formatted = isDecimal
        ? current.toFixed(1)
        : hasComma
          ? Math.round(current).toLocaleString("en-US")
          : String(Math.round(current));
      setDisplay(`${formatted}${suffix}`);
    }, 36);

    return () => window.clearInterval(timer);
  }, [target]);

  return (
    <div className="flex flex-col gap-1">
      <div className="inline-flex items-center gap-[2px]">
        {display.split("").map((char, idx) => (
          <span
            key={`${idx}-${char}`}
            className="font-mono-code relative inline-flex h-9 min-w-[1.5rem] items-center justify-center rounded-[5px] bg-[var(--ink)] px-1.5 text-lg font-medium text-[var(--paper)] shadow-sm"
            style={{
              backgroundImage:
                "linear-gradient(180deg, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0) 49%, rgba(0,0,0,0.28) 50%, rgba(0,0,0,0.08) 100%)",
            }}
          >
            {char}
          </span>
        ))}
      </div>
      <span className="font-mono-code text-[11px] uppercase tracking-[0.12em] text-[var(--ink-soft)]">
        {label}
      </span>
      {sublabel ? <span className="text-xs text-[var(--ink-soft)] opacity-80">{sublabel}</span> : null}
    </div>
  );
}
