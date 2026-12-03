import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEMO_MAYA_DATA } from "@/lib/demo-data";
import { calculateTravellerScore } from "@/lib/scoring";
import { makeCardSnapshot } from "@/lib/share-card";

const mocks = vi.hoisted(() => ({
  publicProfileCard: vi.fn(),
  resolvePublicPassportHandle: vi.fn(),
}));

vi.mock("@/lib/public-profile-card", () => ({ publicProfileCard: mocks.publicProfileCard }));
vi.mock("@/components/PassportProfileClient", () => ({ PassportProfileClient: () => null }));
vi.mock("@/lib/public-passport-handle", () => ({ resolvePublicPassportHandle: mocks.resolvePublicPassportHandle }));

import UserPassportPage, { generateMetadata } from "./page";

const owner = "00000000-0000-4000-8000-000000000001";
const currentCard = {
  ...makeCardSnapshot({ ...DEMO_MAYA_DATA.profile, id: owner, username: "alex_a" }, calculateTravellerScore(DEMO_MAYA_DATA)),
  storageOwner: owner,
};

describe("public profile metadata", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.publicProfileCard.mockResolvedValue(currentCard);
    mocks.resolvePublicPassportHandle.mockImplementation(async (handle: string) => handle);
  });

  it("serves real-account card metadata with stored-image tags", async () => {
    const metadata = await generateMetadata({ params: Promise.resolve({ username: "alex_a" }) });

    expect(mocks.publicProfileCard).toHaveBeenCalledWith("alex_a");
    expect((metadata.openGraph as { images?: unknown }).images).toBeDefined();
    expect((metadata.twitter as { card: string }).card).toBe("summary_large_image");
  });

  it("permanently redirects historical handles to the canonical passport", async () => {
    mocks.resolvePublicPassportHandle.mockResolvedValueOnce("new_handle");

    await expect(UserPassportPage({
      params: Promise.resolve({ username: "old_handle" }),
      searchParams: Promise.resolve({}),
    })).rejects.toMatchObject({ digest: expect.stringContaining("/@new_handle") });

    expect(mocks.resolvePublicPassportHandle).toHaveBeenCalledWith("old_handle");
  });
});
