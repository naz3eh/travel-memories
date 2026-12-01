"use client";
import { useState } from "react";
import { PassportBooklet } from "./PassportBooklet";
import { TravellerClassReveal } from "./TravellerClassReveal";
import { ShareCardModal } from "./ShareCardModal";
import { DEMO_SAM_DATA } from "@/lib/demo-data";
import { calculateTravellerScore } from "@/lib/scoring";

export function LandingPassport() {
  return <PassportBooklet profile={DEMO_SAM_DATA.profile} stamps={DEMO_SAM_DATA.stamps} />;
}
export function LandingClassReveal() {
  const [shareOpen, setShareOpen] = useState(false);
  const score = calculateTravellerScore(DEMO_SAM_DATA);
  return <><TravellerClassReveal profile={DEMO_SAM_DATA.profile} score={score} showBreakdown={false} onShare={() => setShareOpen(true)} />{shareOpen ? <ShareCardModal profile={DEMO_SAM_DATA.profile} score={score} onClose={() => setShareOpen(false)} /> : null}</>;
}
