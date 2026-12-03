import { describe, expect, it, vi } from "vitest";
import { DEMO_MAYA_DATA } from "@/lib/demo-data";
import { startOwnerShareCardRepair } from "./OwnerShareCardRepair";

const ownerProfile = {
  ...DEMO_MAYA_DATA.profile,
  id: "00000000-0000-4000-8000-000000000001",
  username: "alex_a",
  visibility: "public" as const,
  shareCardDataVersion: "version-1",
};

describe("owner share-card repair", () => {
  it("retries current card generation only for an eligible public owner", () => {
    const ensure = vi.fn().mockResolvedValue(undefined);

    expect(startOwnerShareCardRepair(ownerProfile, true, ensure)).toBe(true);
    expect(ensure).toHaveBeenCalledWith("alex_a", "version-1");
    expect(startOwnerShareCardRepair({ ...ownerProfile, visibility: "private" }, true, ensure)).toBe(false);
    expect(startOwnerShareCardRepair(ownerProfile, false, ensure)).toBe(false);
    expect(startOwnerShareCardRepair({ ...ownerProfile, shareCardDataVersion: undefined }, true, ensure)).toBe(false);
    expect(ensure).toHaveBeenCalledOnce();
  });
});
