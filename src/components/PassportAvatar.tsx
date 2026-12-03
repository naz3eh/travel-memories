"use client";

import { useState } from "react";
import { googleAvatarUrl } from "@/lib/avatar";

/**
 * The passport's Google photo, or the traveller-class mascot when there is no
 * photo, the owner chose the mascot, or the photo fails to load.
 */
export function PassportAvatar({ avatarUrl, mascotAsset, mascotAlt, size, className = "", photoClassName = "", mascotClassName = "" }: {
  avatarUrl?: string | null;
  mascotAsset: string;
  mascotAlt: string;
  size: number;
  className?: string;
  photoClassName?: string;
  mascotClassName?: string;
}) {
  // Twice the display size for high-density screens.
  const photo = googleAvatarUrl(avatarUrl, size * 2);
  const [failed, setFailed] = useState<string | null>(null);
  if (photo && failed !== photo) {
    return <img src={photo} alt="" width={size} height={size} referrerPolicy="no-referrer" loading="lazy" decoding="async"
      onError={() => setFailed(photo)} className={`${className} ${photoClassName} object-cover`} />;
  }
  return <img src={mascotAsset} alt={mascotAlt} width={size} height={size} loading="lazy" decoding="async"
    className={`${className} ${mascotClassName} object-contain`} />;
}
