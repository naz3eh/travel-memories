import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEMO_MAYA_DATA } from "@/lib/demo-data";
import { calculateTravellerScore } from "@/lib/scoring";
import { PRODUCTION_SUPABASE_PROJECT_REF } from "@/lib/supabase/environment";

const mocks = vi.hoisted(() => ({
  usePassports: vi.fn(),
  usePalette: vi.fn(),
  ensureStoredCard: vi.fn(),
  loadCanonicalShareCard: vi.fn(),
}));

vi.mock("@/lib/passport-store", () => ({ usePassports: mocks.usePassports }));
vi.mock("@/components/PaletteProvider", () => ({ usePalette: mocks.usePalette }));
vi.mock("@/lib/stored-share-cards", () => ({ ensureStoredCard: mocks.ensureStoredCard }));
vi.mock("@/lib/canonical-share-card", () => ({ loadCanonicalShareCard: mocks.loadCanonicalShareCard }));

import { NativeShareIntentFallback, ShareCardModal, ShareCardPreparationStatus } from "./ShareCardModal";

describe("ShareCardModal fallback states", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_PREVIEW_SUPABASE_PROJECT_REF", PRODUCTION_SUPABASE_PROJECT_REF);
    mocks.usePassports.mockReturnValue({ themeMode: "day" });
    mocks.usePalette.mockReturnValue("a");
  });

  afterEach(() => vi.unstubAllEnvs());

  it("renders safely before a versionless profile has a prepared card", () => {
    const profile = {
      ...DEMO_MAYA_DATA.profile,
      visibility: "public" as const,
      shareCardDataVersion: undefined,
    };

    const markup = renderToStaticMarkup(
      <ShareCardModal profile={profile} score={calculateTravellerScore(DEMO_MAYA_DATA)} onClose={() => {}} />,
    );

    expect(markup).toContain("Preparing your share card");
  });

  it("shows a retry action for an errored preparation", () => {
    const markup = renderToStaticMarkup(
      <ShareCardPreparationStatus status="error" onRetry={() => {}} />,
    );

    expect(markup).toContain("Your card couldn’t be saved");
    expect(markup).toContain("Try again");
  });

  it("offers an explicit X composer after a native share attempt", () => {
    const markup = renderToStaticMarkup(
      <NativeShareIntentFallback href="https://x.com/intent/post?text=draft" visible />,
    );

    expect(markup).toContain('href="https://x.com/intent/post?text=draft"');
    expect(markup).toContain(">Open X</a>");
  });

  it("offers text and link sharing without PNG actions for real accounts in shared preview", () => {
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "preview");
    const profile = {
      ...DEMO_MAYA_DATA.profile,
      id: "00000000-0000-4000-8000-000000000001",
      username: "alex_a",
      visibility: "public" as const,
      shareCardDataVersion: "current-version",
    };

    const markup = renderToStaticMarkup(
      <ShareCardModal profile={profile} score={calculateTravellerScore(DEMO_MAYA_DATA)} onClose={() => {}} />,
    );

    expect(markup).toContain("Card images are off in this shared preview");
    expect(markup).toContain("Share on X");
    expect(markup).toContain("Copy profile link");
    expect(markup).not.toContain("Preparing your share card");
    expect(markup).not.toContain("Download PNG");
    expect(markup).not.toContain("Copy image");
    expect(markup).not.toContain('aria-label="Image format"');
  });
});
