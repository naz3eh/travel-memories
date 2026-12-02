import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ enabled: vi.fn(), authenticate: vi.fn(), cleanup: vi.fn(), rpc: vi.fn(), invalidate: vi.fn() }));
vi.mock("@/lib/preview-account-deletion", () => ({ isPreviewAccountDeletionEnabled: state.enabled }));
vi.mock("@/lib/public-cache-revalidation", () => ({ authenticatedCacheClient: state.authenticate }));
vi.mock("@/lib/delete-account", () => ({ removeOwnedAccountFiles: state.cleanup }));
vi.mock("next/cache", () => ({ revalidatePath: state.invalidate, revalidateTag: state.invalidate }));
import { GET, POST } from "./route";

const ownerId = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
const request = (body: unknown = { confirmation: "DELETE" }, owner = ownerId) => new Request("https://example.com/api/account/deletion", {
  method: "POST", headers: { Authorization: "Bearer verified-token", "X-Passport-Owner": owner, "Content-Type": "application/json" }, body: JSON.stringify(body),
});

describe("account self-deletion boundary", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.enabled.mockReturnValue(true);
    state.authenticate.mockResolvedValue({ userId: ownerId, client: { rpc: state.rpc } });
    state.rpc.mockResolvedValue({ data: false, error: null });
    state.cleanup.mockResolvedValue(undefined);
  });
  it("keeps a disabled/shared environment closed before creating an authenticated client", async () => {
    state.enabled.mockReturnValue(false);
    expect((await POST(request())).status).toBe(503);
    expect(state.authenticate).not.toHaveBeenCalled();
    expect(state.rpc).not.toHaveBeenCalled();
    expect(state.cleanup).not.toHaveBeenCalled();
  });
  it("requires a verified session before any RPC or cleanup", async () => {
    state.authenticate.mockResolvedValue(null);
    expect((await POST(request())).status).toBe(401);
    expect(state.rpc).not.toHaveBeenCalled();
    expect(state.cleanup).not.toHaveBeenCalled();
  });
  it("rejects a stale account-switch guard", async () => {
    expect((await POST(request(undefined, "another-owner"))).status).toBe(403);
    expect(state.rpc).not.toHaveBeenCalled();
  });
  it.each([{ confirmation: "delete" }, { confirmation: "DELETE", userId: "another-owner" }, {}])("rejects absent confirmation and target-ID injection: %j", async body => {
    expect((await POST(request(body))).status).toBe(400);
    expect(state.rpc).not.toHaveBeenCalled();
  });
  it("keeps the uninstalled capability probe read-only", async () => {
    state.rpc.mockResolvedValue({ error: { code: "PGRST202" } });
    const response = await GET(new Request("https://example.com/api/account/deletion", { headers: { "X-Passport-Owner": ownerId } }));
    expect(await response.json()).toMatchObject({ available: false });
    expect(state.rpc).toHaveBeenCalledExactlyOnceWith("prepare_my_account_deletion", { p_confirmation: null });
    expect(state.cleanup).not.toHaveBeenCalled();
  });
  it("fails closed before cleanup when migration is absent", async () => {
    state.rpc.mockResolvedValue({ error: { code: "PGRST202" } });
    expect((await POST(request())).status).toBe(503);
    expect(state.cleanup).not.toHaveBeenCalled();
  });
  it("prepares, cleans the verified owner, then finalizes without a target-ID argument", async () => {
    expect((await POST(request())).status).toBe(204);
    expect(state.rpc.mock.calls).toEqual([
      ["prepare_my_account_deletion", { p_confirmation: null }],
      ["prepare_my_account_deletion", { p_confirmation: "DELETE" }],
      ["delete_my_account", { p_confirmation: "DELETE" }],
    ]);
    expect(state.cleanup).toHaveBeenCalledExactlyOnceWith({ rpc: state.rpc }, ownerId);
    expect(state.cleanup.mock.invocationCallOrder[0]).toBeGreaterThan(state.rpc.mock.invocationCallOrder[1]);
    expect(state.cleanup.mock.invocationCallOrder[0]).toBeLessThan(state.rpc.mock.invocationCallOrder[2]);
  });
  it("never deletes auth rows if Storage cleanup fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    state.cleanup.mockRejectedValue(new Error("Storage unavailable"));
    expect((await POST(request())).status).toBe(503);
    expect(state.rpc).not.toHaveBeenCalledWith("delete_my_account", expect.anything());
    vi.restoreAllMocks();
  });
});
