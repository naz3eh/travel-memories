import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEMO_MAYA_DATA } from "@/lib/demo-data";
import { calculateTravellerScore } from "@/lib/scoring";
import { CARD_ART_VERSION, cardStorageDirectory, makeCardSnapshot } from "@/lib/share-card";
import { PRODUCTION_SUPABASE_PROJECT_REF } from "@/lib/supabase/environment";

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  loadCanonicalShareCard: vi.fn(),
  fetchLeaderboard: vi.fn(),
  leaderboardPercentiles: vi.fn(),
  renderCardPng: vi.fn(),
}));

vi.mock("../supabase/client", () => ({ createClient: mocks.createClient }));
vi.mock("../canonical-share-card", () => ({ loadCanonicalShareCard: mocks.loadCanonicalShareCard }));
vi.mock("../leaderboard-fetch", () => ({ fetchLeaderboard: mocks.fetchLeaderboard }));
vi.mock("../leaderboard", () => ({ leaderboardPercentiles: mocks.leaderboardPercentiles }));
vi.mock("../share-card-browser", () => ({ renderCardPng: mocks.renderCardPng }));

import { ensureStoredCard, resetStoredCardSession, scheduleStoredCard } from "../stored-share-cards";

const owner = "00000000-0000-4000-8000-000000000001";
const dataVersion = "00000000-0000-4000-8000-000000000002";
const card = {
  ...makeCardSnapshot(DEMO_MAYA_DATA.profile, calculateTravellerScore(DEMO_MAYA_DATA)),
  username: "alex_a",
  storageOwner: owner,
  dataVersion,
};
const percentiles = { homePct: 20, worldPct: 30, homeCohortSize: 100, worldCohortSize: 200 };

describe("stored share-card recovery", () => {
  let bucket: {
    list: ReturnType<typeof vi.fn>;
    remove: ReturnType<typeof vi.fn>;
    upload: ReturnType<typeof vi.fn>;
  };
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    resetStoredCardSession();
    vi.clearAllMocks();
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_PREVIEW_SUPABASE_PROJECT_REF", PRODUCTION_SUPABASE_PROJECT_REF);
    bucket = {
      list: vi.fn().mockResolvedValue({ data: [], error: null }),
      remove: vi.fn().mockResolvedValue({ data: null, error: null }),
      upload: vi.fn().mockResolvedValue({ data: null, error: null }),
    };
    const query = { eq: vi.fn(), select: vi.fn().mockResolvedValue({ data: [{ id: owner }], error: null }) };
    query.eq.mockReturnValue(query);
    const client = {
      auth: { getSession: vi.fn().mockResolvedValue({ data: { session: { user: { id: owner }, access_token: "token" } } }) },
      storage: { from: vi.fn(() => bucket) },
      from: vi.fn(() => ({ update: vi.fn(() => query) })),
    };
    mocks.createClient.mockReturnValue(client);
    mocks.loadCanonicalShareCard.mockResolvedValue({ card, dataVersion, revisionPointer: null });
    mocks.fetchLeaderboard.mockResolvedValue([]);
    mocks.leaderboardPercentiles.mockReturnValue(percentiles);
    mocks.renderCardPng.mockResolvedValue(new Blob(["png"], { type: "image/png" }));
    fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) =>
      init?.method === "POST" ? new Response(null, { status: 200 }) : new Response(null, { status: 404 }));
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.useRealTimers();
    resetStoredCardSession();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("waits ten seconds after the latest save before preparing a card", async () => {
    vi.useFakeTimers();
    const passport = {
      ...DEMO_MAYA_DATA,
      profile: {
        ...DEMO_MAYA_DATA.profile,
        username: "alex_a",
        visibility: "public" as const,
        shareCardDataVersion: dataVersion,
      },
    };
    scheduleStoredCard(passport);
    await vi.advanceTimersByTimeAsync(9_000);
    scheduleStoredCard(passport);
    await vi.advanceTimersByTimeAsync(9_999);
    expect(mocks.loadCanonicalShareCard).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(mocks.loadCanonicalShareCard).toHaveBeenCalledTimes(1);
  });

  it("does not read manifests, render, or upload real cards in the shared preview", async () => {
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "preview");
    await ensureStoredCard(card.username, dataVersion);

    expect(mocks.loadCanonicalShareCard).toHaveBeenCalledOnce();
    expect(mocks.createClient).not.toHaveBeenCalled();
    expect(bucket.list).not.toHaveBeenCalled();
    expect(bucket.upload).not.toHaveBeenCalled();
    expect(mocks.fetchLeaderboard).not.toHaveBeenCalled();
    expect(mocks.renderCardPng).not.toHaveBeenCalled();
  });

  it("does not schedule real-account generation on a shared-preview save", async () => {
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "preview");
    vi.useFakeTimers();
    const passport = {
      ...DEMO_MAYA_DATA,
      profile: {
        ...DEMO_MAYA_DATA.profile,
        id: owner,
        username: "alex_a",
        visibility: "public" as const,
        shareCardDataVersion: dataVersion,
      },
    };

    scheduleStoredCard(passport);
    await vi.advanceTimersByTimeAsync(10_000);

    expect(mocks.loadCanonicalShareCard).not.toHaveBeenCalled();
    expect(mocks.renderCardPng).not.toHaveBeenCalled();
  });

  it("reuses immutable PNGs after an interrupted upload and inserts only missing files", async () => {
    bucket.list.mockResolvedValueOnce({ data: [{ name: "day-og.png" }], error: null });

    await ensureStoredCard(card.username, dataVersion);

    const directory = cardStorageDirectory(card);
    expect(mocks.renderCardPng).toHaveBeenCalledTimes(5);
    expect(bucket.upload).toHaveBeenCalledTimes(6);
    expect(bucket.remove).not.toHaveBeenCalled();
    expect(bucket.upload).not.toHaveBeenCalledWith(`${directory}/day-og.png`, expect.anything(), expect.anything());
    for (const [, , options] of bucket.upload.mock.calls) expect(options.upsert).toBe(false);
    const manifestCall = bucket.upload.mock.calls.find(([path]) => path === `${directory}/snapshot.json`);
    expect(manifestCall?.[2].upsert).toBe(false);
    expect(JSON.parse(await (manifestCall?.[1] as Blob).text()).renderVersion).toBe(CARD_ART_VERSION);
  });

  it("reuses a current manifest published by another tab after a cache miss", async () => {
    const concurrentPercentiles = { homePct: 17, worldPct: 27, homeCohortSize: 120, worldCohortSize: 220 };
    let manifestReads = 0;
    fetchMock.mockImplementation(async (_input: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === "POST") return new Response(null, { status: 200 });
      manifestReads++;
      return manifestReads === 1
        ? new Response(null, { status: 404 })
        : new Response(JSON.stringify({ renderVersion: CARD_ART_VERSION, percentiles: concurrentPercentiles }), { status: 200 });
    });
    bucket.list.mockResolvedValueOnce({ data: [{ name: "day-og.png" }, { name: "snapshot.json" }], error: null });

    const stored = await ensureStoredCard(card.username, dataVersion);

    expect(stored.percentiles).toEqual(concurrentPercentiles);
    expect(mocks.fetchLeaderboard).not.toHaveBeenCalled();
    expect(mocks.renderCardPng).not.toHaveBeenCalled();
    expect(bucket.upload).not.toHaveBeenCalled();
    expect(bucket.remove).not.toHaveBeenCalled();
  });

  it("reuses a concurrent manifest after an insert-only publication conflict", async () => {
    const concurrentPercentiles = { homePct: 17, worldPct: 27, homeCohortSize: 120, worldCohortSize: 220 };
    let manifestReads = 0;
    fetchMock.mockImplementation(async (_input: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === "POST") return new Response(null, { status: 200 });
      manifestReads++;
      return manifestReads === 1
        ? new Response(null, { status: 404 })
        : new Response(JSON.stringify({ renderVersion: CARD_ART_VERSION, percentiles: concurrentPercentiles }), { status: 200 });
    });
    bucket.upload.mockImplementation(async (path: string) =>
      path.endsWith("/snapshot.json")
        ? { data: null, error: { message: "already exists" } }
        : { data: null, error: null });

    const stored = await ensureStoredCard(card.username, dataVersion);

    expect(stored.percentiles).toEqual(concurrentPercentiles);
    expect(mocks.renderCardPng).toHaveBeenCalledTimes(6);
    expect(bucket.upload).toHaveBeenCalledTimes(7);
    expect(bucket.remove).not.toHaveBeenCalled();
  });

  it("fails safely on an incompatible manifest without deleting immutable assets", async () => {
    fetchMock.mockImplementation(async (_input: RequestInfo | URL, init?: RequestInit) =>
      init?.method === "POST"
        ? new Response(null, { status: 200 })
        : new Response(JSON.stringify({ renderVersion: "v3", percentiles }), { status: 200 }));

    await expect(ensureStoredCard(card.username, dataVersion)).rejects.toThrow("outdated or invalid");

    expect(bucket.list).not.toHaveBeenCalled();
    expect(bucket.upload).not.toHaveBeenCalled();
    expect(bucket.remove).not.toHaveBeenCalled();
    expect(mocks.renderCardPng).not.toHaveBeenCalled();
  });
});
