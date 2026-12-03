import { afterEach, describe, expect, it, vi } from "vitest";
import { publicLeaderboardEntries } from "@/lib/public-leaderboard";
import { GET } from "../route";

vi.mock("@/lib/public-leaderboard", () => ({ publicLeaderboardEntries: vi.fn() }));
afterEach(() => vi.resetAllMocks());

describe("public rankings HTTP privacy", () => {
  it("makes browsers revalidate while Next manages the ten-minute ISR cache", async () => {
    vi.mocked(publicLeaderboardEntries).mockResolvedValue([]);
    const response = await GET();
    expect(response.headers.get("Cache-Control")).toBe("public, max-age=0, must-revalidate");
    expect(await response.json()).toEqual([]);
  });
  it("lets Next retry failed regeneration instead of caching a 503", async () => {
    vi.mocked(publicLeaderboardEntries).mockRejectedValue(new Error("unavailable"));
    await expect(GET()).rejects.toThrow("unavailable");
  });
});
