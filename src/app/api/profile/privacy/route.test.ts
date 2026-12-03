import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ authenticate: vi.fn(), purge: vi.fn(), tag: vi.fn(), path: vi.fn() }));
vi.mock("@/lib/public-cache-revalidation", () => ({ authenticatedCacheClient: state.authenticate }));
vi.mock("@/lib/retire-share-card", () => ({ retireAllStoredCards: state.purge }));
vi.mock("next/cache", () => ({ revalidateTag: state.tag, revalidatePath: state.path }));
import { POST } from "./route";

const owner = "11111111-1111-4111-8111-111111111111";
let row: { visibility: string; home_country_code: string };
const update = vi.fn((patch: object) => ({ eq: async () => { Object.assign(row, patch); return { error: null }; } }));
const client = { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: row, error: null }) }) }), update }) };
const request = (claim = owner) => new Request("https://preview.example/api/profile/privacy", {
  method: "POST", headers: { "x-passport-owner": claim, "Content-Type": "application/json" }, body: JSON.stringify({ visibility: "private" }),
});

beforeEach(() => {
  vi.clearAllMocks();
  row = { visibility: "public", home_country_code: "IN" };
  state.authenticate.mockResolvedValue({ client, userId: owner });
  state.purge.mockResolvedValue(undefined);
});

describe("immediate privacy withdrawal", () => {
  it("withdraws caches immediately and does not acknowledge success before all cards are purged", async () => {
    let finish!: () => void;
    let entered!: () => void;
    const purging = new Promise<void>(resolve => { finish = resolve; });
    const started = new Promise<void>(resolve => { entered = resolve; });
    state.purge.mockImplementation(() => { entered(); return purging; });
    let settled = false;
    const response = POST(request()).then(value => { settled = true; return value; });
    await started;
    expect(row.visibility).toBe("private");
    expect(state.tag).toHaveBeenCalledWith("public-cards");
    expect(state.tag).toHaveBeenCalledWith("public-leaderboards");
    expect(state.purge).toHaveBeenCalledWith(client, owner);
    expect(settled).toBe(false);
    finish();
    expect((await response).status).toBe(204);
  });

  it("preserves the committed private state and rejects success when Storage needs a retry", async () => {
    state.purge.mockRejectedValue(new Error("Storage unavailable"));
    expect((await POST(request())).status).toBe(503);
    expect(row.visibility).toBe("private");
    expect(state.tag).toHaveBeenCalledWith("public-cards");
  });

  it("rejects stale account claims without writing or deleting anything", async () => {
    expect((await POST(request("22222222-2222-4222-8222-222222222222"))).status).toBe(403);
    expect(update).not.toHaveBeenCalled();
    expect(state.purge).not.toHaveBeenCalled();
  });
});
