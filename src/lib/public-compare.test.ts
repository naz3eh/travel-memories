import { expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { DEMO_SAM_DATA } from "@/lib/demo-data";
import { loadPublicComparePassport, searchPublicCompareCandidates } from "./public-compare";

function profileQuery(result: { data: unknown; error: unknown }) {
  const query = {
    select: vi.fn(),
    eq: vi.fn(),
    ilike: vi.fn(),
    order: vi.fn(),
    limit: vi.fn(),
    maybeSingle: vi.fn(),
  };
  query.select.mockReturnValue(query);
  query.eq.mockReturnValue(query);
  query.ilike.mockReturnValue(query);
  query.order.mockReturnValue(query);
  query.limit.mockResolvedValue(result);
  query.maybeSingle.mockResolvedValue(result);
  return query;
}

it("searches only visible public profiles by username prefix", async () => {
  const query = profileQuery({
    data: [{ username: "maya", display_name: "Maya", home_country_code: "GB" }],
    error: null,
  });
  const client = { from: vi.fn(() => query) } as unknown as SupabaseClient;

  await expect(searchPublicCompareCandidates(client, "ma")).resolves.toEqual([
    { username: "maya", displayName: "Maya", homeCountryCode: "GB" },
  ]);
  expect(query.eq).toHaveBeenCalledWith("visibility", "public");
  expect(query.ilike).toHaveBeenCalledWith("username", "ma%");
  expect(query.limit).toHaveBeenCalledWith(10);
});

it("returns a comparison summary without photos, notes, or original media paths", async () => {
  const query = profileQuery({ data: { username: "demo" }, error: null });
  const client = {
    from: vi.fn(() => query),
    rpc: vi.fn().mockResolvedValue({ data: DEMO_SAM_DATA, error: null }),
  } as unknown as SupabaseClient;

  const result = await loadPublicComparePassport(client, "demo");
  expect(result?.profile).toEqual({ username: "demo", displayName: "Sam Rivers", homeCountryCode: "IN" });
  expect(result?.visitedCountryCodes).toContain("JP");
  expect(result).not.toHaveProperty("visitedCountries");
  expect(JSON.stringify(result)).not.toMatch(/photoUrl|redactedImageUrl|redacted_image_url|notes/);
});

it("does not load an unlisted passport even if visibility changes during the read", async () => {
  const query = profileQuery({ data: { username: "demo" }, error: null });
  const unlistedPassport = {
    ...DEMO_SAM_DATA,
    profile: { ...DEMO_SAM_DATA.profile, visibility: "unlisted" as const },
  };
  const client = {
    from: vi.fn(() => query),
    rpc: vi.fn().mockResolvedValue({ data: unlistedPassport, error: null }),
  } as unknown as SupabaseClient;

  await expect(loadPublicComparePassport(client, "demo")).resolves.toBeNull();
});

it("does not fetch passport details for profiles absent from the public listing", async () => {
  const query = profileQuery({ data: null, error: null });
  const client = {
    from: vi.fn(() => query),
    rpc: vi.fn(),
  } as unknown as SupabaseClient;

  await expect(loadPublicComparePassport(client, "private-user")).resolves.toBeNull();
  expect(client.rpc).not.toHaveBeenCalled();
});
