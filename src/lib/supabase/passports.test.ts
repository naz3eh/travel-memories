import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { JourneyLeg, Stamp, TravellerPassportData } from "@/lib/types";
import { loadOwnedPassport, savePassportChanges, STAMP_BUCKET } from "./passports";

const userId = "0aaa0000-0000-4000-8000-000000000001";
const stampId = "0aaa0000-0000-4000-8000-000000000002";
const copy = "data:image/png;base64,Y29weQ==";
const objectPath = `${userId}/${stampId}.png`;
const nativeFetch = globalThis.fetch.bind(globalThis);
afterEach(() => vi.unstubAllGlobals());

function passport(): TravellerPassportData {
  return {
    profile: {
      id: userId, username: "traveller", displayName: "Traveller", homeCountryCode: "JP",
      bio: "", coverColor: "navy", visibility: "private", countTerritories: false,
      hideExactDates: false, leaderboardOptIn: true, preferredAlbumView: "passport", themeMode: "day",
    },
    visitedCountries: [], stamps: [], memories: [], legs: [], landBorders: [],
  };
}

const stamp: Stamp = {
  id: stampId, countryCode: "JP", kind: "real", direction: "entry", portOfEntry: "NRT",
  stampedDate: "2025-10-02", yearOnly: 2025, redactedImageUrl: copy,
};

function mockSupabase(rows: Record<string, unknown[]> = {}, serverCap = 1000) {
  const success = { data: null, error: null };
  const insert = vi.fn(async (_table: string, _body: unknown) => success as { data: null; error: unknown });
  const upsert = vi.fn(async (_table: string, _body: unknown, _options: unknown): Promise<{ data: null; error: Error | null }> => success);
  const update = vi.fn(async (_table: string, _body: unknown, _key: string, _value: string) => success);
  const deleteRows = vi.fn(async (_table: string, _key: string, _value: string, _column: string, _values: string[]) => success);
  const filter = vi.fn();
  const range = vi.fn(async (table: string, first: number, last: number) => ({
    data: (rows[table] ?? []).slice(first, Math.min(last + 1, first + serverCap)),
    count: rows[table]?.length ?? 0,
    error: null,
  }));
  const from = vi.fn((table: string) => ({
    insert: (body: unknown) => insert(table, body),
    upsert: (body: unknown, options: unknown) => upsert(table, body, options),
    update: (body: unknown) => ({ eq: (key: string, value: string) => update(table, body, key, value) }),
    delete: () => ({ eq: (key: string, value: string) => ({
      in: (column: string, values: string[]) => deleteRows(table, key, value, column, values),
    }) }),
    select: () => ({
      eq: (key: string, value: string) => {
        filter(table, key, value);
        return {
          maybeSingle: async () => ({ data: rows[table]?.[0] ?? null, error: null }),
          order: () => ({ order: () => ({ range: (first: number, last: number) => range(table, first, last) }) }),
        };
      },
    }),
  }));
  const upload = vi.fn(async (_path: string, _body: Blob, _options: { contentType: string; upsert: boolean }) =>
    success as { data: null; error: unknown });
  const remove = vi.fn(async (_paths: string[]) => success);
  const createSignedUrls = vi.fn(async (paths: string[]) => ({
    data: paths.map((path) => ({ path, signedUrl: `https://example.test/signed/${path}` })), error: null,
  }));
  const bucket = vi.fn(() => ({ upload, remove, createSignedUrls }));
  const getSession = vi.fn(async () => ({ data: { session: { user: { id: userId }, access_token: "test-token" } } }));
  const request = vi.fn(async (url: string, init?: RequestInit) => {
    if (url !== "/api/profile/privacy") return nativeFetch(url, init);
    return init?.method === "POST" ? new Response(null, { status: 204 })
      : rows.profiles?.[0] ? Response.json(rows.profiles[0]) : new Response(null, { status: 404 });
  });
  vi.stubGlobal("fetch", request);
  const client = { from, storage: { from: bucket }, auth: { getSession } } as unknown as SupabaseClient;
  return { client, from, filter, range, insert, update, upsert, deleteRows, bucket, upload, remove, createSignedUrls, request, getSession };
}

describe("Supabase passports", () => {
  it("creates the account-owned profile and saves its visited countries using the schema columns", async () => {
    const mock = mockSupabase();
    const next = { ...passport(), visitedCountries: [{ countryCode: "JP", status: "visited" as const, visitYear: 2025 }] };
    await savePassportChanges(mock.client, userId, undefined, next);
    expect(mock.insert).toHaveBeenCalledWith("profiles", expect.objectContaining({
      id: userId, username: "traveller", display_name: "Traveller", home_country_code: "JP", visibility: "private",
    }));
    expect(mock.upsert).toHaveBeenCalledWith("visited_countries", [
      { profile_id: userId, country_code: "JP", status: "visited", visit_year: 2025, is_hidden: false },
    ], { onConflict: "profile_id,country_code" });
  });

  it("writes only changed profile settings and refuses a different account's passport", async () => {
    const mock = mockSupabase();
    const before = passport();
    const next = { ...before, profile: { ...before.profile, hideExactDates: true } };
    await savePassportChanges(mock.client, userId, before, next);
    expect(mock.request).toHaveBeenCalledWith("/api/profile/privacy", expect.objectContaining({
      method: "POST", body: JSON.stringify({ hide_exact_dates: true }),
      headers: expect.objectContaining({ "X-Passport-Owner": userId }),
    }));
    expect(mock.update).not.toHaveBeenCalled();
    expect(mock.upsert).not.toHaveBeenCalled();
    await expect(savePassportChanges(mock.client, stampId, before, next)).rejects.toThrow("Only the owner");
  });

  it("awaits the reviewed copy upload before persisting just its private object path", async () => {
    const mock = mockSupabase();
    let finishUpload!: (result: { data: null; error: null }) => void;
    mock.upload.mockImplementationOnce(() => new Promise((resolve) => { finishUpload = resolve; }));
    const previous = passport();
    const save = savePassportChanges(mock.client, userId, previous, { ...previous, stamps: [stamp] });
    await vi.waitFor(() => expect(mock.upload).toHaveBeenCalledOnce());
    expect(mock.bucket).toHaveBeenCalledWith(STAMP_BUCKET);
    const [path, blob, options] = mock.upload.mock.calls[0];
    expect(path).toBe(objectPath);
    expect(await blob.text()).toBe("copy");
    expect(options).toEqual({ contentType: "image/png", upsert: false });
    expect(mock.insert).not.toHaveBeenCalled();
    finishUpload({ data: null, error: null });
    await save;
    expect(mock.insert).toHaveBeenCalledWith("stamps", expect.objectContaining({
      profile_id: userId, id: stampId, stamped_date: "2025-10-02", redacted_image_url: objectPath,
    }));
  });

  it("rejects non-reviewed URLs and removes uploaded objects if the stamp insert fails", async () => {
    const mock = mockSupabase();
    const previous = passport();
    await expect(savePassportChanges(mock.client, userId, previous, {
      ...previous, stamps: [{ ...stamp, redactedImageUrl: "https://example.test/original.png" }],
    })).rejects.toThrow("A reviewed stamp image is required");
    expect(mock.upload).not.toHaveBeenCalled();
    mock.insert.mockResolvedValueOnce({ data: null, error: new Error("Insert failed") });
    await expect(savePassportChanges(mock.client, userId, previous, {
      ...previous, stamps: [stamp],
    })).rejects.toThrow("Insert failed");
    expect(mock.remove).toHaveBeenCalledWith([objectPath]);
  });

  it("hydrates the owner with fresh signed URLs and never signs other folders or full URLs", async () => {
    const mock = mockSupabase({
      profiles: [{ id: userId, username: "traveller", display_name: "Traveller", home_country_code: "JP" }],
      visited_countries: [{ country_code: "JP", status: "visited", visit_year: 2025 }],
      stamps: [
        { id: stampId, country_code: "JP", kind: "real", redacted_image_url: objectPath },
        { id: "foreign", kind: "real", redacted_image_url: `another-owner/${stampId}.png` },
        { id: "url", kind: "real", redacted_image_url: "https://example.test/original.png" },
      ],
    });
    const loaded = await loadOwnedPassport(mock.client, userId);
    expect(mock.request).toHaveBeenCalledWith("/api/profile/privacy", expect.objectContaining({
      cache: "no-store", headers: expect.objectContaining({ "X-Passport-Owner": userId }),
    }));
    expect(mock.filter).toHaveBeenCalledWith("stamps", "profile_id", userId);
    expect(mock.createSignedUrls).toHaveBeenCalledWith([objectPath], 3600);
    expect(loaded?.profile).toMatchObject({ displayName: "Traveller", homeCountryCode: "JP" });
    expect(loaded?.visitedCountries).toEqual([{ countryCode: "JP", status: "visited", visitYear: 2025 }]);
    expect(loaded?.stamps.map((item) => item.redactedImageUrl)).toEqual([
      `https://example.test/signed/${objectPath}`, undefined, undefined,
    ]);
  });

  it("distinguishes a confirmed account without a profile from a stored passport", async () => {
    const mock = mockSupabase();
    expect(await loadOwnedPassport(mock.client, userId)).toBeNull();
    expect(mock.from).not.toHaveBeenCalled();
    expect(mock.bucket).not.toHaveBeenCalled();
  });

  it("round-trips the local arrival date and scheduled departure time for imported flights", async () => {
    const leg: JourneyLeg = {
      id: stampId, mode: "flight", originCode: "SFO", destinationCode: "NRT", distanceKm: 8222,
      departureDate: "2025-10-02", departureTime: "13:15", scheduledDepartureTime: "12:50",
      arrivalDate: "2025-10-03", arrivalTime: "16:45", source: "flighty",
    };
    const mock = mockSupabase();
    const previous = passport();
    await savePassportChanges(mock.client, userId, previous, { ...previous, legs: [leg] });
    const [, rows] = mock.upsert.mock.calls[0];
    expect(rows).toEqual([expect.objectContaining({
      arrival_date: "2025-10-03", scheduled_departure_time: "12:50",
    })]);

    const read = mockSupabase({ profiles: [{ id: userId }], journey_legs: rows as unknown[] });
    const loaded = await loadOwnedPassport(read.client, userId);
    expect(loaded?.legs[0]).toMatchObject(leg);
  });

  it("rejects a duplicate flight before writing its imported country and generated stamp", async () => {
    const previous = passport();
    const leg: JourneyLeg = {
      id: "0aaa0000-0000-4000-8000-000000000003", mode: "flight", originCode: "MIA", destinationCode: "SJU",
      departureDate: "2025-10-02", distanceKm: 0, source: "flighty", externalId: "same-flight",
    };
    const generatedStamp: Stamp = {
      id: "generated-pr", countryCode: "PR", kind: "generated", direction: "entry",
      portOfEntry: "PR", yearOnly: 2025,
    };
    const mock = mockSupabase();
    mock.upsert.mockImplementation(async (table) => ({
      data: null,
      error: table === "journey_legs" ? new Error("duplicate flight") : null,
    }));

    await expect(savePassportChanges(mock.client, userId, previous, {
      ...previous,
      legs: [leg],
      visitedCountries: [{ countryCode: "PR", status: "visited", visitYear: 2025 }],
      stamps: [generatedStamp],
    })).rejects.toThrow("duplicate flight");

    expect(mock.upsert).toHaveBeenCalledOnce();
    expect(mock.upsert).toHaveBeenCalledWith("journey_legs", expect.any(Array), { onConflict: "id" });
  });

  it("deletes removed flight legs only from the owning profile", async () => {
    const leg: JourneyLeg = {
      id: stampId, mode: "flight", originCode: "SFO", destinationCode: "NRT", distanceKm: 8222,
      departureDate: "2025-10-02", source: "manual",
    };
    const previous = { ...passport(), legs: [leg] };
    const mock = mockSupabase();

    await savePassportChanges(mock.client, userId, previous, { ...previous, legs: [] });

    expect(mock.deleteRows).toHaveBeenCalledWith("journey_legs", "profile_id", userId, "id", [leg.id]);
  });

  it("fetches every owner list page even when the server limit is lower than the requested range", async () => {
    const tables = ["visited_countries", "stamps", "memories", "journey_legs", "land_borders"];
    const data = [{ id: "first" }, { id: "second" }, { id: "third" }];
    const mock = mockSupabase({
      profiles: [{ id: userId }],
      ...Object.fromEntries(tables.map((table) => [table, data])),
    }, 2);
    const loaded = await loadOwnedPassport(mock.client, userId);
    expect([
      loaded?.visitedCountries, loaded?.stamps, loaded?.memories, loaded?.legs, loaded?.landBorders,
    ].map((rows) => rows?.length)).toEqual([3, 3, 3, 3, 3]);
    for (const table of tables) {
      expect(mock.range).toHaveBeenCalledWith(table, 0, 999);
      expect(mock.range).toHaveBeenCalledWith(table, 2, 1001);
      expect(mock.filter).toHaveBeenCalledWith(table, "profile_id", userId);
    }
  });
});
