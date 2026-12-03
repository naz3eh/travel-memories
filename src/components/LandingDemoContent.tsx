"use client";
import { LandingPassportScroll } from "./LandingPassportScroll";
import { DEMO_SAM_DATA } from "@/lib/demo-data";

export function LandingPassport() {
  return <LandingPassportScroll profile={DEMO_SAM_DATA.profile} stamps={DEMO_SAM_DATA.stamps} />;
}
