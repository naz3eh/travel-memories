import { describe, expect, it, vi } from "vitest";
import { GET } from "../route";
import * as rankings from "@/lib/public-leaderboard";

const pngSize = (buf: Buffer) => ({ width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) });

describe("/api/og share cards", () => {
  it("does not cache a temporary rankings outage as a share snapshot", async () => {
    const lookup = vi.spyOn(rankings, "publicLeaderboardEntries").mockRejectedValueOnce(new Error("offline"));
    try {
      const response = await GET(new Request("http://localhost/api/og?username=qa_real_person&countries=3&home=IN"));
      expect(response.status).toBe(503);
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(response.headers.get("vercel-cdn-cache-control")).toBeNull();
    } finally {
      lookup.mockRestore();
    }
  });
  it("does not enrich an old real-user link with an unshared backend home country", async () => {
    const lookup = vi.spyOn(rankings, "publicLeaderboardEntries").mockResolvedValue([]);
    try {
      const response = await GET(new Request("http://localhost/api/og?username=qa_real_person&countries=3"));
      expect(response.status).toBe(200);
      expect(lookup).not.toHaveBeenCalled();
      expect(pngSize(Buffer.from(await response.arrayBuffer()))).toEqual({ width: 1600, height: 900 });
    } finally {
      lookup.mockRestore();
    }
  }, 30000);
  it("caches real-user card snapshots in the browser and CDN instead of regenerating each request", async () => {
    const response = await GET(new Request("http://localhost/api/og?username=qa_real_person&countries=0"));
    expect(response.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");
    expect(response.headers.get("vercel-cdn-cache-control")).toBe("public, s-maxage=31536000, immutable");
    expect(pngSize(Buffer.from(await response.arrayBuffer()))).toEqual({ width: 1600, height: 900 });
  }, 30000);
  it.each([
    ["og", 1600, 900],
    ["square", 1600, 1600],
    ["story", 1080, 1920],
  ])("renders %s at %ix%i", async (format, width, height) => {
    const res = await GET(new Request(`http://localhost/api/og?username=demo&format=${format}`));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/png");
    expect(res.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");
    const buf = Buffer.from(await res.arrayBuffer());
    expect(pngSize(buf)).toEqual({ width, height });
  }, 30000);
  it.each(["og", "square", "story"])("renders a distinct moonlit %s card", async format => {
    const [day, night] = await Promise.all(["day", "night"].map(theme => GET(new Request(`http://localhost/api/og?username=demo&format=${format}&theme=${theme}`)).then(async response => Buffer.from(await response.arrayBuffer()))));
    expect(pngSize(night)).toEqual(pngSize(day));
    expect(night.equals(day)).toBe(false);
  }, 30000);
});
