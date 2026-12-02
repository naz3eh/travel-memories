import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEMO_MAYA_DATA } from "@/lib/demo-data";
import { calculateTravellerScore } from "@/lib/scoring";
import { CARD_ART_VERSION, cardRevision, makeCardSnapshot } from "@/lib/share-card";
import { PRODUCTION_SUPABASE_PROJECT_REF } from "@/lib/supabase/environment";

const mocks = vi.hoisted(() => ({ loadCanonicalShareCard: vi.fn() }));

vi.mock("next/cache", () => ({ unstable_cache: (handler: unknown) => handler }));
vi.mock("../canonical-share-card", () => ({ loadCanonicalShareCard: mocks.loadCanonicalShareCard }));

import { publicProfileCard } from "../public-profile-card";

const owner = "00000000-0000-4000-8000-000000000001";
const profile = { ...DEMO_MAYA_DATA.profile, id: owner, username: "alex_a", shareCardDataVersion: "version" };
const card = { ...makeCardSnapshot(profile, calculateTravellerScore(DEMO_MAYA_DATA)), storageOwner: owner, dataVersion: "version" };

function manifest(paletteId: string, renderVersion = CARD_ART_VERSION) {
  return new Response(JSON.stringify({ paletteId, renderVersion }), { status: 200 });
}

describe("public share-card manifest", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_PREVIEW_SUPABASE_PROJECT_REF", PRODUCTION_SUPABASE_PROJECT_REF);
    mocks.loadCanonicalShareCard.mockResolvedValue({ card, revisionPointer: cardRevision(card) });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("returns fresh authorized facts without a stored image or manifest cache in shared preview", async () => {
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "preview");
    const currentCard = { ...card, name: "Current Name", countries: 4 };
    mocks.loadCanonicalShareCard.mockResolvedValue({ card: currentCard, revisionPointer: cardRevision(card) });
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);

    const current = await publicProfileCard(profile.username, "b");

    expect(current).toMatchObject({ name: "Current Name", countries: 4, paletteId: "b" });
    expect(current).not.toHaveProperty("publishedRevision");
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("restores palette identity from the current stored manifest", async () => {
    const paletteCard = { ...card, paletteId: "b" as const };
    const revision = cardRevision(paletteCard);
    mocks.loadCanonicalShareCard.mockResolvedValue({ card, revisionPointer: revision });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(manifest("b")));

    const published = await publicProfileCard(profile.username);

    expect(published).toMatchObject({ paletteId: "b", publishedRevision: revision });
  });

  it("finds a requested current palette after another palette became the pointer", async () => {
    const latest = { ...card, paletteId: "b" as const };
    const requested = { ...card, paletteId: "a" as const };
    const revision = cardRevision(requested);
    mocks.loadCanonicalShareCard.mockResolvedValue({ card, revisionPointer: cardRevision(latest) });
    const fetcher = vi.fn().mockResolvedValue(manifest("a"));
    vi.stubGlobal("fetch", fetcher);

    const published = await publicProfileCard(profile.username, "a");

    expect(fetcher).toHaveBeenCalledWith(expect.stringContaining(`/${revision}/snapshot.json`), { cache: "no-store" });
    expect(published).toMatchObject({ paletteId: "a", publishedRevision: revision });
  });

  it("falls back rather than serving another palette when the requested manifest is absent", async () => {
    const latest = { ...card, paletteId: "b" as const };
    mocks.loadCanonicalShareCard.mockResolvedValue({ card, revisionPointer: cardRevision(latest) });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 404 })));

    expect(await publicProfileCard(profile.username, "a")).toBeNull();
  });

  it("does not serve a manifest from an older artwork version", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(manifest("a", "v4")));

    expect(await publicProfileCard(profile.username)).toBeNull();
  });
});
