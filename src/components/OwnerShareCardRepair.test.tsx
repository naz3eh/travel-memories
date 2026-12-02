import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEMO_MAYA_DATA } from "@/lib/demo-data";
import { PRODUCTION_SUPABASE_PROJECT_REF } from "@/lib/supabase/environment";
import { startOwnerShareCardRepair } from "./OwnerShareCardRepair";

const ownerProfile = {
  ...DEMO_MAYA_DATA.profile,
  id: "00000000-0000-4000-8000-000000000001",
  username: "alex_a",
  visibility: "public" as const,
  shareCardDataVersion: "version-1",
};

describe("owner share-card repair", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_PREVIEW_SUPABASE_PROJECT_REF", PRODUCTION_SUPABASE_PROJECT_REF);
  });

  afterEach(() => vi.unstubAllEnvs());

  it("retries current card generation only for an eligible public owner", () => {
    const ensure = vi.fn().mockResolvedValue(undefined);

    expect(startOwnerShareCardRepair(ownerProfile, true, ensure)).toBe(true);
    expect(ensure).toHaveBeenCalledWith("alex_a", "version-1");
    expect(startOwnerShareCardRepair({ ...ownerProfile, visibility: "private" }, true, ensure)).toBe(false);
    expect(startOwnerShareCardRepair(ownerProfile, false, ensure)).toBe(false);
    expect(startOwnerShareCardRepair({ ...ownerProfile, shareCardDataVersion: undefined }, true, ensure)).toBe(false);
    expect(ensure).toHaveBeenCalledOnce();
  });

  it("does not repair real-account cards in the shared preview", () => {
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "preview");
    const ensure = vi.fn().mockResolvedValue(undefined);

    expect(startOwnerShareCardRepair(ownerProfile, true, ensure)).toBe(false);
    expect(ensure).not.toHaveBeenCalled();
  });
});
