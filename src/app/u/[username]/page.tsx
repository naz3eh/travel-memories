import React from "react";
import { PassportProfileClient } from "@/components/PassportProfileClient";
import { DEMO_PROFILES } from "@/lib/demo-data";
import { passportShareMetadata } from "@/lib/share-card-metadata";
import { calculateTravellerScore } from "@/lib/scoring";
import { cardImagePath, makeCardSnapshot } from "@/lib/share-card";
import { publicProfileCard } from "@/lib/public-profile-card";
import { resolvePublicPassportHandle } from "@/lib/public-passport-handle";
import { notFound, permanentRedirect } from "next/navigation";
import { loadPublicPassport } from "@/lib/public-passport";

export const revalidate = 600;
export function generateStaticParams() { return Object.keys(DEMO_PROFILES).map(username => ({ username })); }

type UserPageProps = {
  params: Promise<{ username: string }>;
  searchParams?: Promise<{ reveal?: string | string[] }>;
};

export async function generateMetadata({ params }: UserPageProps) {
  const username = (await params).username.toLowerCase();
  if (!Object.hasOwn(DEMO_PROFILES, username)) {
    const card = await publicProfileCard(username);
    if (!card) {
      // No current stored card yet (it renders when the owner next opens their passport):
      // still describe the passport so links preview with a title and summary.
      const passport = await loadPublicPassport(username).catch(() => null);
      if (!passport) return {};
      return passportShareMetadata(makeCardSnapshot(passport.profile, calculateTravellerScore(passport)));
    }
    return passportShareMetadata(card, cardImagePath(card));
  }
  const data = DEMO_PROFILES[username];
  const card = makeCardSnapshot(data.profile, calculateTravellerScore(data));
  return passportShareMetadata(card, cardImagePath(card));
}

export default async function UserPassportPage({ params }: UserPageProps) {
  const username = (await params).username;
  const canonical = await resolvePublicPassportHandle(username);
  if (canonical !== username.toLowerCase()) permanentRedirect(`/@${canonical}`);
  if (Object.hasOwn(DEMO_PROFILES, canonical)) return <PassportProfileClient username={canonical} />;
  // Server-rendered public passport for every visitor; unknown or private handles get the 404 page,
  // which still shows owners their own passport from their session.
  const passport = await loadPublicPassport(canonical);
  if (!passport) notFound();
  return <PassportProfileClient username={canonical} publicPassport={passport} />;
}
