import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEMO_MAYA_DATA } from "@/lib/demo-data";
import { calculateTravellerScore } from "@/lib/scoring";
import { makeCardSnapshot } from "@/lib/share-card";
import { PRODUCTION_SUPABASE_PROJECT_REF } from "@/lib/supabase/environment";

const mocks = vi.hoisted(() => ({
  publicProfileCard: vi.fn(),
  resolvePublicPassportHandle: vi.fn(),
  resolveAnonymousPassportHandle: vi.fn(),
}));

vi.mock("@/lib/public-profile-card", () => ({ publicProfileCard: mocks.publicProfileCard }));
vi.mock("@/components/PassportProfileClient", () => ({ PassportProfileClient: () => null }));
vi.mock("@/lib/public-passport-handle", () => ({ resolvePublicPassportHandle: mocks.resolvePublicPassportHandle }));
vi.mock("@/lib/anonymous-passport-handle", () => ({ resolveAnonymousPassportHandle: mocks.resolveAnonymousPassportHandle }));

import UserPassportPage, { generateMetadata } from "./page";

const owner = "00000000-0000-4000-8000-000000000001";
const currentCard = {
  ...makeCardSnapshot({ ...DEMO_MAYA_DATA.profile, id: owner, username: "alex_a" }, calculateTravellerScore(DEMO_MAYA_DATA)),
  storageOwner: owner,
};

describe("public profile metadata", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_PREVIEW_SUPABASE_PROJECT_REF", PRODUCTION_SUPABASE_PROJECT_REF);
    mocks.publicProfileCard.mockResolvedValue(currentCard);
    mocks.resolvePublicPassportHandle.mockImplementation(async (handle: string) => handle);
    mocks.resolveAnonymousPassportHandle.mockImplementation(async (handle: string) => handle);
  });

  afterEach(() => vi.unstubAllEnvs());

  it("uses current real-account text without stored-image metadata in shared preview", async () => {
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "preview");

    const metadata = await generateMetadata({ params: Promise.resolve({ username: "alex_a" }) });

    expect(mocks.publicProfileCard).toHaveBeenCalledWith("alex_a");
    expect((metadata.openGraph as { images?: unknown }).images).toBeUndefined();
    expect((metadata.twitter as { card: string }).card).toBe("summary");
  });

  it("uses uncached anonymous alias resolution in the shared preview", async () => {
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "preview");
    mocks.resolveAnonymousPassportHandle.mockResolvedValueOnce("new_handle");

    await expect(UserPassportPage({
      params: Promise.resolve({ username: "old_handle" }),
      searchParams: Promise.resolve({}),
    })).rejects.toMatchObject({ digest: expect.stringContaining("/@new_handle") });

    expect(mocks.resolveAnonymousPassportHandle).toHaveBeenCalledWith("old_handle");
    expect(mocks.resolvePublicPassportHandle).not.toHaveBeenCalled();
  });
});
