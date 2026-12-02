import React from "react";
import { PassportProfileClient } from "@/components/PassportProfileClient";
import { DEMO_PROFILES } from "@/lib/demo-data";
import { shareCardMetadata } from "@/lib/share-card-metadata";
import { calculateTravellerScore } from "@/lib/scoring";
import { cardImagePath, makeCardSnapshot } from "@/lib/share-card";
import { publicProfileCard } from "@/lib/public-profile-card";
import { resolveAnonymousPassportHandle } from "@/lib/anonymous-passport-handle";
import { resolvePublicPassportHandle } from "@/lib/public-passport-handle";
import { isSharedDatabasePreview } from "@/lib/shared-preview";
import { permanentRedirect } from "next/navigation";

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
    if (!card) return {};
    const imagePath = isSharedDatabasePreview() && card.storageOwner ? undefined : cardImagePath(card);
    return shareCardMetadata(
      `${card.name} | Travel Memories`, "Explore this travel passport, then create your own.",
      `/@${card.username}`, imagePath,
    );
  }
  const data = DEMO_PROFILES[username];
  const score = calculateTravellerScore(data);
  return shareCardMetadata(
    `${data.profile.displayName} · ${score.travellerClass.name} | Travel Memories`,
    `Explore ${data.profile.displayName}’s travel passport, then create your own.`,
    `/@${username}`,
    cardImagePath(makeCardSnapshot(data.profile, score)),
  );
}

export default async function UserPassportPage({ params }: UserPageProps) {
  const username = (await params).username;
  const canonical = await (isSharedDatabasePreview()
    ? resolveAnonymousPassportHandle(username)
    : resolvePublicPassportHandle(username));
  if (canonical !== username.toLowerCase()) permanentRedirect(`/@${canonical}`);
  return <PassportProfileClient username={canonical} />;
}
