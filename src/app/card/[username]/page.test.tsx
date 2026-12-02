import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEMO_MAYA_DATA } from "@/lib/demo-data";
import { calculateTravellerScore } from "@/lib/scoring";
import { makeCardSnapshot } from "@/lib/share-card";

const mocks = vi.hoisted(() => ({
  publicProfileCard: vi.fn(),
  loadCanonicalShareCard: vi.fn(),
}));

vi.mock("@/lib/public-profile-card", () => ({ publicProfileCard: mocks.publicProfileCard }));
vi.mock("@/lib/canonical-share-card", () => ({ loadCanonicalShareCard: mocks.loadCanonicalShareCard }));

import SharedCardPage, { generateMetadata } from "./page";

const profile = { ...DEMO_MAYA_DATA.profile, username: "alex_a", displayName: "Alex & Jo" };
const card = { ...makeCardSnapshot(profile, calculateTravellerScore(DEMO_MAYA_DATA)), storageOwner: "00000000-0000-4000-8000-000000000001" };
const props = {
  params: Promise.resolve({ username: "Alex_A" }),
  searchParams: Promise.resolve({}),
};

describe("shared card fallback", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.publicProfileCard.mockResolvedValue(null);
    mocks.loadCanonicalShareCard.mockResolvedValue({ card, revisionPointer: "old-revision", dataVersion: "version" });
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
  });
});
