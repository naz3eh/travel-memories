import React from "react";
import { PassportProfileClient } from "@/components/PassportProfileClient";
import { DEMO_PROFILES } from "@/lib/demo-data";
import { shareCardMetadata } from "@/lib/share-card-metadata";
import { calculateTravellerScore } from "@/lib/scoring";

type UserPageProps = {
  params: Promise<{ username: string }>;
  searchParams: Promise<{ reveal?: string | string[] }>;
};

export async function generateMetadata({ params }: UserPageProps) {
  const username = (await params).username.toLowerCase();
  if (!Object.hasOwn(DEMO_PROFILES, username)) return {};
  const data = DEMO_PROFILES[username];
  const score = calculateTravellerScore(data);
  return shareCardMetadata(
    `${data.profile.displayName} · ${score.travellerClass.name} | Travel Memories`,
    `Explore ${data.profile.displayName}’s travel passport, then create your own.`,
    `/@${username}`,
    `/api/og?username=${username}`,
  );
}

export default async function UserPassportPage({ params, searchParams }: UserPageProps) {
  const [{ username }, { reveal }] = await Promise.all([params, searchParams]);
  return <PassportProfileClient username={username} reveal={reveal === "1"} />;
}
