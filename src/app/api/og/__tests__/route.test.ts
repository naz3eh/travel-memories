import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "../route";
import { CARD_DIMENSIONS, makeCardSnapshot } from "@/lib/share-card";
import { publicProfileCard } from "@/lib/public-profile-card";
import { DEMO_SAM_DATA } from "@/lib/demo-data";
import { calculateTravellerScore } from "@/lib/scoring";
import { PRODUCTION_SUPABASE_PROJECT_REF } from "@/lib/supabase/environment";

vi.mock("@/lib/public-profile-card", () => ({ publicProfileCard: vi.fn() }));
beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "production");
  vi.stubEnv("NEXT_PUBLIC_PREVIEW_SUPABASE_PROJECT_REF", PRODUCTION_SUPABASE_PROJECT_REF);
  vi.mocked(publicProfileCard).mockImplementation(async username =>
    username === "demo" ? makeCardSnapshot(DEMO_SAM_DATA.profile, calculateTravellerScore(DEMO_SAM_DATA)) : null);
});

afterEach(() => vi.unstubAllEnvs());

describe("stored share images", () => {
  it("never trusts forged stats on old real-user requests", async () => {
    const response = await GET(new Request("http://localhost/api/og?username=qa_person&countries=3&home=IN"));
    expect(response.status).toBe(404);
    expect(response.headers.get("content-type")).not.toBe("image/png");
    expect(vi.mocked(publicProfileCard)).toHaveBeenCalledWith("qa_person");
  });
  it("rejects arbitrary output sizes", async () => {
    expect((await GET(new Request("http://localhost/api/og?format=arbitrary&width=8000"))).status).toBe(400);
  });
  it("preserves old demo URLs while discarding forged stats", async () => {
    const response = await GET(new Request("http://localhost/api/og?username=demo&countries=9999&points=999999"));
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toContain("/assets/share-cards/demo/");
  });

  it("withholds real stored images in shared preview while preserving demo assets", async () => {
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "preview");
    const owner = "00000000-0000-4000-8000-000000000001";
    const realCard = {
      ...makeCardSnapshot({ ...DEMO_SAM_DATA.profile, id: owner, username: "qa_person" }, calculateTravellerScore(DEMO_SAM_DATA)),
      storageOwner: owner,
      publishedRevision: "a".repeat(64),
    };
    vi.mocked(publicProfileCard).mockResolvedValue(realCard);

    const realResponse = await GET(new Request(`http://localhost/api/og?username=qa_person&revision=${realCard.publishedRevision}&palette=b`));
    expect(realResponse.status).toBe(404);
    expect(realResponse.headers.get("location")).toBeNull();
    expect(realResponse.headers.get("cache-control")).toBe("no-store");

    vi.mocked(publicProfileCard).mockResolvedValue(makeCardSnapshot(DEMO_SAM_DATA.profile, calculateTravellerScore(DEMO_SAM_DATA)));
    const demoResponse = await GET(new Request("http://localhost/api/og?username=demo"));
    expect(demoResponse.status).toBe(302);
    expect(demoResponse.headers.get("location")).toContain("/assets/share-cards/demo/");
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
