import React from "react";
import type { Metadata } from "next";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEMO_MAYA_DATA } from "@/lib/demo-data";
import { calculateTravellerScore } from "@/lib/scoring";
import { cardImagePath, makeCardSnapshot } from "@/lib/share-card";

const mocks = vi.hoisted(() => ({
  publicProfileCard: vi.fn(),
  loadCanonicalShareCard: vi.fn(),
  resolvePublicPassportHandle: vi.fn(),
}));

vi.mock("@/lib/public-profile-card", () => ({ publicProfileCard: mocks.publicProfileCard }));
vi.mock("@/lib/canonical-share-card", () => ({ loadCanonicalShareCard: mocks.loadCanonicalShareCard }));
vi.mock("@/lib/public-passport-handle", () => ({ resolvePublicPassportHandle: mocks.resolvePublicPassportHandle }));
vi.mock("@/lib/public-passport", () => ({ loadPublicPassport: vi.fn() }));
vi.mock("@/components/PassportProfileClient", () => ({ PassportProfileClient: () => null }));

import SharedCardPage, { generateMetadata } from "./page";
import { generateMetadata as profileMetadata } from "../../u/[username]/page";

const profile = { ...DEMO_MAYA_DATA.profile, username: "alex_a", displayName: "Alex & Jo" };
const card = { ...makeCardSnapshot(profile, calculateTravellerScore(DEMO_MAYA_DATA)), storageOwner: "00000000-0000-4000-8000-000000000001" };
const props = {
  params: Promise.resolve({ username: "alex_a" }),
  searchParams: Promise.resolve({}),
};

describe("shared card fallback", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.publicProfileCard.mockResolvedValue(null);
    mocks.loadCanonicalShareCard.mockResolvedValue({ card, revisionPointer: "old-revision", dataVersion: "version" });
    mocks.resolvePublicPassportHandle.mockImplementation(async (handle: string) => handle);
  });

  it("leads with View passport, linking the live profile", async () => {
    mocks.publicProfileCard.mockResolvedValue({ ...card, publishedRevision: "b".repeat(64) });
    const markup = renderToStaticMarkup(await SharedCardPage(props));
    expect(markup.indexOf("View passport")).toBeGreaterThan(-1);
    expect(markup.indexOf("View passport")).toBeLessThan(markup.indexOf("Create my passport"));
    expect(markup).toContain('href="/@alex_a"');
  });

  it("keeps an old publication link useful without serving its stale image", async () => {
    const markup = renderToStaticMarkup(await SharedCardPage(props));
    expect(markup).toContain("Current passport summary");
    expect(markup).toContain("A current card image isn’t available");
    expect(markup).not.toContain("<img");
    expect(markup).not.toContain("Top 100");

    const metadata = await generateMetadata(props);
    expect((metadata.openGraph as { images?: unknown }).images).toBeUndefined();
    expect(metadata.alternates?.canonical).toBeInstanceOf(URL);
    expect((metadata.alternates?.canonical as URL).host).toBe("passport.naz3eh.com");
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

  it("serves an absolute stored PNG as a large card, ignores ?palette= and canonicalizes to the profile", async () => {
    const published = { ...card, paletteId: "c" as const, publishedRevision: "b".repeat(64) };
    mocks.publicProfileCard.mockResolvedValue(published);
    const metadata = await generateMetadata({
      params: Promise.resolve({ username: "alex_a" }),
      searchParams: Promise.resolve({ palette: "c", theme: "night" }),
    });
    expect(mocks.publicProfileCard).toHaveBeenCalledWith("alex_a");
    const image = (metadata.openGraph as { images: Array<{ url: URL }> }).images[0].url;

    expect((metadata.twitter as { card: string }).card).toBe("summary_large_image");
    expect(image).toBeInstanceOf(URL);
    expect(image.pathname).toContain(`/share-cards/${card.storageOwner}/${published.publishedRevision}/night-og.png`);
    expect((metadata.alternates?.canonical as URL).host).toBe("passport.naz3eh.com");
    expect((metadata.alternates?.canonical as URL).href).toBe("https://passport.naz3eh.com/@alex_a");
    expect((metadata.openGraph as { url: URL }).url.href).toBe("https://passport.naz3eh.com/@alex_a");
  });

  it("keeps demo palette selection on the static safe image", async () => {
    const demoCard = makeCardSnapshot(DEMO_MAYA_DATA.profile, calculateTravellerScore(DEMO_MAYA_DATA));
    mocks.publicProfileCard.mockResolvedValue(demoCard);
    const metadata = await generateMetadata({
      params: Promise.resolve({ username: "maya" }),
      searchParams: Promise.resolve({ palette: "c", theme: "night" }),
    });

    const image = (metadata.openGraph as { images: Array<{ url: URL }> }).images[0].url;
    expect(image.pathname).toContain(cardImagePath({ ...demoCard, paletteId: "c", theme: "night" }));
  });

  it("permanently redirects public historical handles, keeping theme and dropping palette", async () => {
    mocks.resolvePublicPassportHandle.mockResolvedValueOnce("current_handle");
    await expect(generateMetadata({
      params: Promise.resolve({ username: "old_handle" }),
      searchParams: Promise.resolve({ palette: "c", theme: "night" }),
    })).rejects.toMatchObject({
      digest: expect.stringContaining("/@current_handle/card?theme=night;"),
    });
    expect(mocks.resolvePublicPassportHandle).toHaveBeenCalledWith("old_handle");
  });

  it("has the same og and twitter tags as the profile page, which the tweet links to", async () => {
    mocks.publicProfileCard.mockResolvedValue({ ...card, publishedRevision: "b".repeat(64) });
    const fromCard = await generateMetadata(props);
    const fromProfile = await profileMetadata({ params: Promise.resolve({ username: "alex_a" }) });
    const tags = (metadata: Metadata) => JSON.parse(JSON.stringify({
      title: metadata.title, description: metadata.description, canonical: metadata.alternates?.canonical,
      openGraph: metadata.openGraph, twitter: metadata.twitter,
    }));

    expect(tags(fromCard)).toEqual(tags(fromProfile));
    expect(tags(fromProfile)).toMatchObject({
      title: `Alex & Jo · ${calculateTravellerScore(DEMO_MAYA_DATA).travellerClass.name} | Travel Memories`,
      description: expect.stringMatching(/\d+ countries · \d+ continents? .*\d+ Traveller Score points$/),
      canonical: "https://passport.naz3eh.com/@alex_a",
      openGraph: { url: "https://passport.naz3eh.com/@alex_a", images: [{ width: 1600, height: 900 }] },
      twitter: { card: "summary_large_image", images: [{ width: 1600, height: 900 }] },
    });
  });
});
