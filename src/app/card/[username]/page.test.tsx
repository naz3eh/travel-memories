import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEMO_MAYA_DATA } from "@/lib/demo-data";
import { calculateTravellerScore } from "@/lib/scoring";
import { cardImagePath, makeCardSnapshot } from "@/lib/share-card";
import { PRODUCTION_SUPABASE_PROJECT_REF } from "@/lib/supabase/environment";

const mocks = vi.hoisted(() => ({
  publicProfileCard: vi.fn(),
  loadCanonicalShareCard: vi.fn(),
  resolvePublicPassportHandle: vi.fn(),
  resolveAnonymousPassportHandle: vi.fn(),
}));

vi.mock("@/lib/public-profile-card", () => ({ publicProfileCard: mocks.publicProfileCard }));
vi.mock("@/lib/canonical-share-card", () => ({ loadCanonicalShareCard: mocks.loadCanonicalShareCard }));
vi.mock("@/lib/public-passport-handle", () => ({ resolvePublicPassportHandle: mocks.resolvePublicPassportHandle }));
vi.mock("@/lib/anonymous-passport-handle", () => ({ resolveAnonymousPassportHandle: mocks.resolveAnonymousPassportHandle }));

import SharedCardPage, { generateMetadata } from "./page";

const profile = { ...DEMO_MAYA_DATA.profile, username: "alex_a", displayName: "Alex & Jo" };
const card = { ...makeCardSnapshot(profile, calculateTravellerScore(DEMO_MAYA_DATA)), storageOwner: "00000000-0000-4000-8000-000000000001" };
const props = {
  params: Promise.resolve({ username: "alex_a" }),
  searchParams: Promise.resolve({}),
};

describe("shared card fallback", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_PREVIEW_SUPABASE_PROJECT_REF", PRODUCTION_SUPABASE_PROJECT_REF);
    mocks.publicProfileCard.mockResolvedValue(null);
    mocks.loadCanonicalShareCard.mockResolvedValue({ card, revisionPointer: "old-revision", dataVersion: "version" });
    mocks.resolvePublicPassportHandle.mockImplementation(async (handle: string) => handle);
    mocks.resolveAnonymousPassportHandle.mockImplementation(async (handle: string) => handle);
  });

  afterEach(() => vi.unstubAllEnvs());

  it("keeps an old publication link useful without serving its stale image", async () => {
    const markup = renderToStaticMarkup(await SharedCardPage(props));
    expect(markup).toContain("Current passport summary");
    expect(markup).toContain("A current card image isn’t available");
    expect(markup).not.toContain("<img");
    expect(markup).not.toContain("Top 100");

    const metadata = await generateMetadata(props);
    expect((metadata.openGraph as { images?: unknown }).images).toBeUndefined();
    expect(metadata.alternates?.canonical).toBeInstanceOf(URL);
  });

  it("shows a current account summary without treating its manifest-less snapshot as an image", async () => {
    const current = { ...card, name: "Current name", countries: 2 };
    mocks.publicProfileCard.mockResolvedValue(current);

    const markup = renderToStaticMarkup(await SharedCardPage(props));
    const metadata = await generateMetadata(props);

    expect(markup).toContain("Current passport summary");
    expect(markup).toContain("Current name");
    expect(markup).not.toContain("<img");
    expect((metadata.openGraph as { images?: unknown }).images).toBeUndefined();
    expect((metadata.twitter as { card: string }).card).toBe("summary");
  });

  it("serves an absolute stored PNG as a large card and canonicalizes the page URL", async () => {
    const published = { ...card, paletteId: "c" as const, publishedRevision: "b".repeat(64) };
    mocks.publicProfileCard.mockResolvedValue(published);
    const metadata = await generateMetadata({
      params: Promise.resolve({ username: "alex_a" }),
      searchParams: Promise.resolve({ palette: "c", theme: "night" }),
    });
    expect(mocks.publicProfileCard).toHaveBeenCalledWith("alex_a", "c");
    const image = (metadata.openGraph as { images: Array<{ url: URL }> }).images[0].url;

    expect((metadata.twitter as { card: string }).card).toBe("summary_large_image");
    expect(image).toBeInstanceOf(URL);
    expect(image.pathname).toContain(`/share-cards/${card.storageOwner}/${published.publishedRevision}/night-og.png`);
    expect((metadata.alternates?.canonical as URL).pathname).toBe("/@alex_a/card");
    expect((metadata.alternates?.canonical as URL).searchParams.get("palette")).toBe("c");
  });

  it("keeps demo palette selection on the static safe image", async () => {
    const demoCard = makeCardSnapshot(DEMO_MAYA_DATA.profile, calculateTravellerScore(DEMO_MAYA_DATA));
    mocks.publicProfileCard.mockResolvedValue(demoCard);
    const metadata = await generateMetadata({
      params: Promise.resolve({ username: "maya" }),
      searchParams: Promise.resolve({ palette: "b", theme: "night" }),
    });

    const image = (metadata.openGraph as { images: Array<{ url: URL }> }).images[0].url;
    expect(image.pathname).toContain(cardImagePath({ ...demoCard, paletteId: "b", theme: "night" }));
  });

  it("permanently redirects public historical handles while preserving palette and theme", async () => {
    mocks.resolvePublicPassportHandle.mockResolvedValueOnce("current_handle");
    await expect(generateMetadata({
      params: Promise.resolve({ username: "old_handle" }),
      searchParams: Promise.resolve({ palette: "b", theme: "night" }),
    })).rejects.toMatchObject({
      digest: expect.stringContaining("/@current_handle/card?palette=b&theme=night"),
    });
    expect(mocks.resolvePublicPassportHandle).toHaveBeenCalledWith("old_handle");
  });

  it("uses uncached anonymous alias resolution in the shared preview", async () => {
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "preview");
    mocks.resolveAnonymousPassportHandle.mockResolvedValueOnce("current_handle");

    await expect(generateMetadata({
      params: Promise.resolve({ username: "old_handle" }),
      searchParams: Promise.resolve({ palette: "b" }),
    })).rejects.toMatchObject({
      digest: expect.stringContaining("/@current_handle/card?palette=b"),
    });

    expect(mocks.resolveAnonymousPassportHandle).toHaveBeenCalledWith("old_handle");
    expect(mocks.resolvePublicPassportHandle).not.toHaveBeenCalled();
  });
});
