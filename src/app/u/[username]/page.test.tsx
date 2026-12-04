import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEMO_MAYA_DATA } from "@/lib/demo-data";
import { calculateTravellerScore } from "@/lib/scoring";
import { makeCardSnapshot } from "@/lib/share-card";

const mocks = vi.hoisted(() => ({
  publicProfileCard: vi.fn(),
  resolvePublicPassportHandle: vi.fn(),
  loadPublicPassport: vi.fn(),
}));

vi.mock("@/lib/public-profile-card", () => ({ publicProfileCard: mocks.publicProfileCard }));
vi.mock("@/components/PassportProfileClient", () => ({ PassportProfileClient: () => null }));
vi.mock("@/lib/public-passport-handle", () => ({ resolvePublicPassportHandle: mocks.resolvePublicPassportHandle }));
vi.mock("@/lib/public-passport", () => ({ loadPublicPassport: mocks.loadPublicPassport }));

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

  it("server-renders a real user's public passport for any visitor", async () => {
    const passport = { ...DEMO_MAYA_DATA, profile: { ...DEMO_MAYA_DATA.profile, id: "", username: "alex_a" }, memories: [] };
    mocks.loadPublicPassport.mockResolvedValueOnce(passport);
    const page = await UserPassportPage({ params: Promise.resolve({ username: "alex_a" }), searchParams: Promise.resolve({}) });
    expect(mocks.loadPublicPassport).toHaveBeenCalledWith("alex_a");
    expect(page.props).toMatchObject({ username: "alex_a", publicPassport: passport });
  });

  it("answers unknown or private handles with the 404 page", async () => {
    mocks.loadPublicPassport.mockResolvedValueOnce(null);
    await expect(UserPassportPage({ params: Promise.resolve({ username: "nobody_here" }), searchParams: Promise.resolve({}) }))
      .rejects.toMatchObject({ digest: expect.stringContaining("NEXT_HTTP_ERROR_FALLBACK;404") });
  });

  it("keeps demo passports on the built-in data", async () => {
    const page = await UserPassportPage({ params: Promise.resolve({ username: "maya" }), searchParams: Promise.resolve({}) });
    expect(mocks.loadPublicPassport).not.toHaveBeenCalled();
    expect(page.props).toEqual({ username: "maya" });
  });

  it("still describes a passport whose share card isn't rendered yet", async () => {
    mocks.publicProfileCard.mockResolvedValueOnce(null);
    mocks.loadPublicPassport.mockResolvedValueOnce({ ...DEMO_MAYA_DATA, profile: { ...DEMO_MAYA_DATA.profile, id: "", username: "alex_a", displayName: "Alex" } });
    const metadata = await generateMetadata({ params: Promise.resolve({ username: "alex_a" }) });
    expect(metadata.title).toMatch(/^Alex · .+ \| Travel Memories$/);
    expect((metadata.twitter as { card: string }).card).toBe("summary");
    expect(metadata.alternates?.canonical).toBe("https://passport.naz3eh.com/@alex_a");
  });
});
