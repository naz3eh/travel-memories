import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEMO_MAYA_DATA } from "@/lib/demo-data";
import { calculateTravellerScore } from "@/lib/scoring";
import { CARD_ART_VERSION, cardRevision, makeCardSnapshot } from "@/lib/share-card";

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
    mocks.loadCanonicalShareCard.mockResolvedValue({ card, revisionPointer: cardRevision(card) });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("restores palette identity from the current stored manifest", async () => {
    const paletteCard = { ...card, paletteId: "c" as const };
    const revision = cardRevision(paletteCard);
    mocks.loadCanonicalShareCard.mockResolvedValue({ card, revisionPointer: revision });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(manifest("c")));

    const published = await publicProfileCard(profile.username);

    expect(published).toMatchObject({ paletteId: "c", publishedRevision: revision });
  });

  it("resolves a requested palette against its own revision", async () => {
    const requested = { ...card, paletteId: "c" as const };
    const revision = cardRevision(requested);
    mocks.loadCanonicalShareCard.mockResolvedValue({ card, revisionPointer: revision });
    const fetcher = vi.fn().mockResolvedValue(manifest("c"));
    vi.stubGlobal("fetch", fetcher);

    const published = await publicProfileCard(profile.username, "c");

    expect(fetcher).toHaveBeenCalledWith(expect.stringContaining(`/${revision}/snapshot.json`), { cache: "no-store" });
    expect(published).toMatchObject({ paletteId: "c", publishedRevision: revision });
  });

  it("falls back rather than serving a stale copy when the requested manifest is absent", async () => {
    const latest = { ...card, paletteId: "c" as const };
    mocks.loadCanonicalShareCard.mockResolvedValue({ card, revisionPointer: cardRevision(latest) });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 404 })));

    expect(await publicProfileCard(profile.username, "c")).toBeNull();
  });

  it("does not serve a manifest from an older artwork version", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(manifest("c", "v4")));

    expect(await publicProfileCard(profile.username)).toBeNull();
  });
});
