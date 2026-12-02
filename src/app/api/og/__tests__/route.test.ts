import fs from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "../route";
import { CARD_DIMENSIONS, makeCardSnapshot } from "@/lib/share-card";
import { publicProfileCard } from "@/lib/public-profile-card";
import { DEMO_SAM_DATA } from "@/lib/demo-data";
import { calculateTravellerScore } from "@/lib/scoring";

vi.mock("@/lib/public-profile-card", () => ({ publicProfileCard: vi.fn() }));
beforeEach(() => vi.mocked(publicProfileCard).mockImplementation(async username =>
  username === "demo" ? makeCardSnapshot(DEMO_SAM_DATA.profile, calculateTravellerScore(DEMO_SAM_DATA)) : null));

describe("stored share images", () => {
  it("rejects forged stats even for real-user requests", async () => {
    const response = await GET(new Request("http://localhost/api/og?username=qa_person&countries=3&home=IN"));
    expect(response.status).toBe(400);
    expect(response.headers.get("content-type")).not.toBe("image/png");
    expect(vi.mocked(publicProfileCard)).not.toHaveBeenCalled();
  });
  it("rejects arbitrary output sizes", async () => {
    expect((await GET(new Request("http://localhost/api/og?format=arbitrary&width=8000"))).status).toBe(400);
  });
  it.each(Object.entries(CARD_DIMENSIONS))("redirects %s to an already-built PNG at the exact size", async (format, size) => {
    const response = await GET(new Request(`http://localhost/api/og?username=demo&format=${format}`));
    expect(response.status).toBe(302);
    const image = new URL(response.headers.get("location")!);
    expect(image.pathname).toMatch(/^\/assets\/share-cards\/demo\/[a-f0-9]{64}\/day-/);
    const png = fs.readFileSync(path.join(process.cwd(), "public", image.pathname));
    expect({width: png.readUInt32BE(16), height: png.readUInt32BE(20)}).toEqual(size);
  });
});
