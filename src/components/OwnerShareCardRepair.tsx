"use client";

import { useEffect, useRef } from "react";
import { ensureStoredCard } from "@/lib/stored-share-cards";
import { isCardOwner } from "@/lib/share-card";
import { isSharedDatabasePreview } from "@/lib/shared-preview";
import type { Profile } from "@/lib/types";

type EnsureStoredCard = (username: string, expectedVersion?: string) => Promise<unknown>;

export function startOwnerShareCardRepair(
  profile: Profile,
  isOwner: boolean,
  ensure: EnsureStoredCard = ensureStoredCard,
): boolean {
  if (isSharedDatabasePreview() && isCardOwner(profile.id)) return false;
  if (!isOwner || profile.visibility === "private" || !profile.shareCardDataVersion || !isCardOwner(profile.id)) return false;
  void ensure(profile.username, profile.shareCardDataVersion).catch(() => undefined);
  return true;
}

export function OwnerShareCardRepair({ profile, isOwner }: { profile: Profile; isOwner: boolean }) {
  const attemptedUsername = useRef<string | null>(null);

  useEffect(() => {
    if (attemptedUsername.current === profile.username) return;
    if (startOwnerShareCardRepair(profile, isOwner)) attemptedUsername.current = profile.username;
  }, [isOwner, profile.id, profile.shareCardDataVersion, profile.username, profile.visibility]);

  return null;
}
