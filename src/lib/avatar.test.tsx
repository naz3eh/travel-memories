import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { googleAvatarUrl } from "./avatar";
import { PassportAvatar } from "@/components/PassportAvatar";
import { passportLeaderboardEntry } from "./leaderboard";
import { toPublicPassport } from "./public-passport";
import { DEMO_MAYA_DATA } from "./demo-data";

const photo = "https://lh3.googleusercontent.com/a/ACg8ocK-test=s96-c";

describe("Google avatar", () => {
  it("accepts only Google profile-photo URLs and sizes them", () => {
    expect(googleAvatarUrl(photo)).toBe(photo);
    expect(googleAvatarUrl(photo, 128)).toBe("https://lh3.googleusercontent.com/a/ACg8ocK-test=s128-c");
    expect(googleAvatarUrl("https://lh3.googleusercontent.com/a/abc", 64)).toBe("https://lh3.googleusercontent.com/a/abc=s64-c");
    for (const bad of ["http://lh3.googleusercontent.com/a/x", "https://evil.example/x.png", "https://googleusercontent.com.evil.example/x",
      'https://lh3.googleusercontent.com/a/x" onerror="x', "", null, undefined, 42]) {
      expect(googleAvatarUrl(bad)).toBeUndefined();
    }
  });

  it("renders the photo without a referrer, or the mascot when there is none", () => {
    const withPhoto = renderToStaticMarkup(<PassportAvatar avatarUrl={photo} mascotAsset="/m.svg" mascotAlt="The Fledgling" size={64} />);
    expect(withPhoto).toContain('referrerPolicy="no-referrer"');
    expect(withPhoto).toContain("=s128-c");
    expect(withPhoto).not.toContain("/m.svg");
    for (const avatarUrl of [undefined, "https://evil.example/x.png"]) {
      const mascot = renderToStaticMarkup(<PassportAvatar avatarUrl={avatarUrl} mascotAsset="/m.svg" mascotAlt="The Fledgling" size={64} />);
      expect(mascot).toContain('src="/m.svg"');
      expect(mascot).toContain('alt="The Fledgling"');
    }
  });

  it("carries the photo through the public profile and leaderboard read paths", () => {
    const raw = { profile: { username: "alex_a", display_name: "Alex", avatar_url: photo }, stamps: [] };
    expect(toPublicPassport(raw, "https://p.supabase.co")?.profile.avatarUrl).toBe(photo);
    expect(toPublicPassport({ ...raw, profile: { ...raw.profile, avatar_url: "https://evil.example/x.png" } }, "https://p.supabase.co")?.profile.avatarUrl).toBeUndefined();
    expect(passportLeaderboardEntry({ ...DEMO_MAYA_DATA, profile: { ...DEMO_MAYA_DATA.profile, avatarUrl: photo } }).avatarUrl).toBe(photo);
    expect(passportLeaderboardEntry(DEMO_MAYA_DATA).avatarUrl).toBeUndefined();
  });
});
