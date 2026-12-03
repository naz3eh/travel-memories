"use client";

import { useState } from "react";
import { usePassports } from "@/lib/passport-store";
import { Card } from "@/components/ui/card";

const OPTIONS = [
  { value: "google", label: "Google photo" },
  { value: "mascot", label: "Traveller mascot" },
] as const;

/** Account setting: show the Google photo or the traveller mascot as the passport avatar. */
export function ProfilePhotoChoice() {
  const { activePassport, setAvatarSource } = usePassports();
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!activePassport) return null;
  const current = activePassport.profile.avatarSource ?? "google";

  const choose = async (source: "google" | "mascot") => {
    if (source === current || saving) return;
    setSaving(true);
    setFailed(false);
    const saved = await setAvatarSource(source);
    setSaving(false);
    setFailed(!saved);
  };

  return <Card asChild className="mt-10 rounded-2xl border-[var(--rule)] p-6"><fieldset disabled={saving} aria-describedby="profile-photo-hint">
    <legend className="float-left mb-3 w-full text-2xl">Profile photo</legend>
    <div className="clear-both flex flex-wrap gap-2">
      {OPTIONS.map(({ value, label }) => (
        <label key={value} className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-4 text-sm font-semibold focus-within:outline-2 focus-within:outline-offset-[5px] focus-within:outline-[var(--ring)] ${
          current === value ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--paper)]" : "border-[var(--rule)] text-[var(--ink)]"}`}>
          <input type="radio" name="profile-photo" value={value} checked={current === value}
            onChange={() => void choose(value)} className="sr-only" />
          {label}
        </label>
      ))}
    </div>
    <p id="profile-photo-hint" className="mt-3 text-sm text-[var(--ink-soft)]">
      Shown on your passport, leaderboard and compare pages. Share cards always use your mascot.
    </p>
    {saving ? <p role="status" className="mt-2 text-xs text-[var(--ink-soft)]">Saving…</p> : null}
    {failed ? <p role="alert" className="mt-2 text-xs text-[var(--coral-deep)]">Couldn’t save your choice. Please try again.</p> : null}
  </fieldset></Card>;
}
