"use client";
import { PassportBooklet } from "./PassportBooklet";
import { DEMO_SAM_DATA } from "@/lib/demo-data";

export function LandingPassport() {
  return <PassportBooklet profile={DEMO_SAM_DATA.profile} stamps={DEMO_SAM_DATA.stamps} />;
}
