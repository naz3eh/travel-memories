"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { TravellerClassReveal } from "./TravellerClassReveal";
import type { Profile, ScoreBreakdown } from "@/lib/types";

const ShareCardModal = dynamic(() => import("./ShareCardModal").then(m => m.ShareCardModal), { ssr: false });

/** Server-render the real first slide so its height is intrinsic from first paint.
 * Only the share dialog is deferred; no fixed-height placeholder or page-flip bundle. */
export function LandingClassReveal({ profile, score }: { profile: Profile; score: ScoreBreakdown }) {
  const [shareOpen, setShareOpen] = useState(false);
  return <>
    <TravellerClassReveal profile={profile} score={score} showBreakdown={false} onShare={() => setShareOpen(true)} />
    {shareOpen ? <ShareCardModal profile={profile} score={score} onClose={() => setShareOpen(false)} /> : null}
  </>;
}
