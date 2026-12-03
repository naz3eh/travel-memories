import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { JourneyLeg, Memory, Stamp, TravellerPassportData } from "@/lib/types";
import { loadOwnedPassport, MemoryPhotoUploadError, savePassportChanges, STAMP_BUCKET } from "./passports";
import { memoryPhotoSrc } from "@/lib/memory-photo";

const userId = "0aaa0000-0000-4000-8000-000000000001";
const stampId = "0aaa0000-0000-4000-8000-000000000002";
const copy = "data:image/png;base64,Y29weQ==";
const objectPath = `${userId}/${stampId}.png`;
const nativeFetch = globalThis.fetch.bind(globalThis);
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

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
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://supabase.test");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "test-anon-key");
  const success = { data: null, error: null };
  const insert = vi.fn(async (_table: string, _body: unknown) => success as { data: null; error: unknown });
  const upsert = vi.fn(async (_table: string, _body: unknown, _options: unknown): Promise<{ data: null; error: Error | null }> => success);
  const update = vi.fn(async (_table: string, _body: unknown, _key: string, _value: string) => success);
  const deleteRows = vi.fn(async (table: string, ownerKey: string, ownerId: string, keyColumn: string, ids: string[]) => {
    rows[table] = (rows[table] ?? []).filter((row) => {
      const record = row as Record<string, unknown>;
      return record[ownerKey] !== ownerId || !ids.includes(String(record[keyColumn]));
    });
    return success;
  });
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
    select: (selectedColumns?: string) => ({
      eq: (key: string, value: string) => {
        filter(table, key, value);
        const matches = (row: unknown, extraKey?: string, extraValue?: unknown) => {
          const record = row as Record<string, unknown>;
          return record[key] === value && (extraKey === undefined || record[extraKey] === extraValue);
        };
        const project = (row: unknown) => {
          if (!selectedColumns || selectedColumns === "*") return row;
          const record = row as Record<string, unknown>;
          return Object.fromEntries(selectedColumns.split(",").map((column) => [column, record[column]]));
        };
        return {
          maybeSingle: async () => ({ data: rows[table]?.find((row) => matches(row)) ?? null, error: null }),
          order: () => ({ order: () => ({ range: (first: number, last: number) => range(table, first, last) }) }),
          in: async (column: string, values: string[]) => ({
            data: (rows[table] ?? []).filter((row) => matches(row) && values.includes(String((row as Record<string, unknown>)[column]))).map(project),
            error: null,
          }),
          eq: (column: string, columnValue: unknown) => ({
            limit: async (limit: number) => ({
              data: (rows[table] ?? []).filter((row) => matches(row, column, columnValue)).slice(0, limit).map(project),
              error: null,
            }),
          }),
        };
      },
    }),
  }));
  const upload = vi.fn(async (_path: string, _body: Blob, _options: { contentType: string; upsert: boolean }) =>
    success as { data: null; error: unknown });
  const remove = vi.fn(async (_paths: string[]) => ({ data: null, error: null as unknown }));
  const createSignedUrls = vi.fn(async (paths: string[]) => ({
    data: paths.map((path) => ({ path, signedUrl: `https://example.test/signed/${path}` })), error: null,
  }));
  const list = vi.fn(async (_path: string) => ({
    data: [] as { name: string; id?: string | null }[], error: null as unknown,
  }));
  const bucket = vi.fn((_name: string) => ({ upload, remove, createSignedUrls, list }));
  let sessionUserId = userId;
  let sessionAccessToken = "test-token";
  let storageListFailure: string | undefined;
  let storageRemoveFailure: string | undefined;
  const requests: { url: string; authorization: string | null; body?: string }[] = [];
  const getSession = vi.fn(async () => ({ data: { session: { user: { id: sessionUserId }, access_token: sessionAccessToken } } }));
  const rpc = vi.fn(async (_name: string, args: Record<string, unknown>): Promise<{ data: unknown; error: unknown }> => {
    const deletes = (args.p_deletes ?? {}) as Record<string, string[]>;
    const deletedStampIds = deletes.stamps ?? [];
    const deletedMemoryIds = deletes.memories ?? [];
    const deletedStampPhotos = (rows.stamps ?? []).flatMap((row) => {
      const record = row as Record<string, unknown>;
      return deletedStampIds.includes(String(record.id)) && typeof record.redacted_image_url === "string"
        ? [record.redacted_image_url] : [];
    });
    const deletedMemoryPhotos = (rows.memories ?? []).flatMap((row) => {
      const record = row as Record<string, unknown>;
      return deletedMemoryIds.includes(String(record.id)) && typeof record.photo_url === "string"
        ? [record.photo_url] : [];
    });
    rows.stamps = (rows.stamps ?? []).filter((row) => !deletedStampIds.includes(String((row as Record<string, unknown>).id)));
    rows.memories = (rows.memories ?? []).filter((row) => !deletedMemoryIds.includes(String((row as Record<string, unknown>).id)));
    return {
      data: {
        share_card_data_version: "version",
        previous_share_card_revision: (rows.profiles?.[0] as Record<string, unknown> | undefined)?.share_card_revision ?? null,
        deleted_stamp_photos: deletedStampPhotos,
        deleted_memory_photos: deletedMemoryPhotos,
      },
      error: null,
    };
  });
  const request = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof Request ? input.url : input.href;
    const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
    const body = typeof init?.body === "string" ? init.body : undefined;
    requests.push({ url, authorization: headers.get("Authorization"), body });
    if (url.includes("/storage/v1/object/list/")) {
      if (storageListFailure) {
        const message = storageListFailure;
        storageListFailure = undefined;
        return Response.json({ message }, { status: 400 });
      }
      return Response.json([]);
    }
    if (url.includes("/storage/v1/object/") && !url.includes("/list/")) {
      if (storageRemoveFailure) {
        const message = storageRemoveFailure;
        storageRemoveFailure = undefined;
        return Response.json({ message }, { status: 400 });
      }
      return Response.json([]);
    }
    if (url.includes("/rest/v1/")) {
      const parsed = new URL(url);
      const table = parsed.pathname.split("/").at(-1)!;
      const referenceColumn = ["redacted_image_url", "photo_url"].find((column) => parsed.searchParams.has(column));
      const profileId = parsed.searchParams.get("profile_id")?.replace(/^eq\./, "");
      const referencePath = referenceColumn ? parsed.searchParams.get(referenceColumn)?.replace(/^eq\./, "") : undefined;
      const references = (rows[table] ?? []).filter((row) => {
        const record = row as Record<string, unknown>;
        return record.profile_id === profileId && referenceColumn !== undefined && record[referenceColumn] === referencePath;
      }).map((row) => ({ id: (row as Record<string, unknown>).id }));
      return Response.json(references);
    }
    if (url === "/api/cache/revalidate") return new Response(null, { status: 204 });
    if (url !== "/api/profile/privacy") return nativeFetch(url, init);
    return init?.method === "POST" ? new Response(null, { status: 204 })
      : rows.profiles?.[0] ? Response.json(rows.profiles[0]) : new Response(null, { status: 404 });
  });
  vi.stubGlobal("fetch", request);
  const client = { from, rpc, storage: { from: bucket }, auth: { getSession } } as unknown as SupabaseClient;
  return {
    client, from, filter, range, insert, update, upsert, deleteRows, bucket, upload, remove, createSignedUrls, list,
    request, requests, getSession, rpc,
    setSession: (id: string, token: string) => { sessionUserId = id; sessionAccessToken = token; },
    failNextStorageList: (message: string) => { storageListFailure = message; },
    failNextStorageRemove: (message: string) => { storageRemoveFailure = message; },
  };
}

describe("Supabase passports", () => {
  it("saves the account-owned profile and countries in one atomic RPC using schema columns", async () => {
    const mock = mockSupabase();
    const next = { ...passport(), visitedCountries: [{ countryCode: "JP", status: "visited" as const, visitYear: 2025 }] };
    await savePassportChanges(mock.client, userId, undefined, next);
    expect(mock.rpc).toHaveBeenCalledOnce();
    const [name, payload] = mock.rpc.mock.calls[0];
    expect(name).toBe("save_passport_changes");
    expect(payload).toMatchObject({
      p_user_id: userId,
      p_profile: { username: "traveller", display_name: "Traveller", home_country_code: "JP", visibility: "private" },
      p_upserts: { visited_countries: [
        { country_code: "JP", status: "visited", visit_year: 2025, is_hidden: false },
      ] },
    });
    expect((payload.p_profile as Record<string, unknown>).username_source).toBeUndefined();
    expect(mock.insert).not.toHaveBeenCalled();
    expect(mock.upsert).not.toHaveBeenCalled();
  });

  it("writes only changed profile settings and refuses a different account's passport", async () => {
    const mock = mockSupabase();
    const before = passport();
    const next = { ...before, profile: { ...before.profile, hideExactDates: true } };
    await savePassportChanges(mock.client, userId, before, next);
    expect(mock.request).not.toHaveBeenCalledWith("/api/profile/privacy", expect.objectContaining({ method: "POST" }));
    expect(mock.update).not.toHaveBeenCalled();
    expect(mock.upsert).not.toHaveBeenCalled();
    expect(mock.rpc).toHaveBeenCalledWith("save_passport_changes", expect.objectContaining({
      p_profile: { hide_exact_dates: true },
    }));
    await expect(savePassportChanges(mock.client, stampId, before, next)).rejects.toThrow("Only the owner");
  });

  it("purges every stored-card revision for restrictive profile and content changes", async () => {
    const mock = mockSupabase();
    const before = { ...passport(), profile: { ...passport().profile, visibility: "public" as const }, stamps: [stamp] };
    const changes = [
      { ...before, profile: { ...before.profile, visibility: "unlisted" as const } },
      { ...before, profile: { ...before.profile, leaderboardOptIn: false } },
      { ...before, profile: { ...before.profile, hideExactDates: true } },
      { ...before, stamps: [{ ...stamp, isHidden: true }] },
      { ...before, stamps: [] },
    ];

    for (const next of changes) {
      const result = await savePassportChanges(mock.client, userId, before, next);
      expect(result.privacyPurge).toEqual(expect.any(Function));
      await result.privacyPurge?.();
      await result.mediaCleanup;
    }

    const cardListRequests = mock.requests.filter(({ url }) => url.includes("/storage/v1/object/list/share-cards"));
    expect(cardListRequests).toHaveLength(changes.length);
    expect(cardListRequests.every(({ authorization }) => authorization === "Bearer test-token")).toBe(true);
    expect(mock.requests.filter(({ url }) => url === "/api/cache/revalidate")).toHaveLength(changes.length);
  });

  it("keeps restrictive cleanup bound to the saving owner's session after an account switch", async () => {
    const mock = mockSupabase();
    const before = { ...passport(), profile: { ...passport().profile, visibility: "public" as const } };
    const result = await savePassportChanges(mock.client, userId, before, {
      ...before, profile: { ...before.profile, visibility: "private" as const },
    });

    mock.setSession("0bbb0000-0000-4000-8000-000000000001", "other-account-token");
    await result.privacyPurge?.();

    expect(mock.requests.find(({ url }) => url.includes("/storage/v1/object/list/share-cards"))?.authorization)
      .toBe("Bearer test-token");
    expect(mock.requests.find(({ url }) => url === "/api/cache/revalidate")?.authorization)
      .toBe("Bearer test-token");
  });

  it("keeps ordinary profile edits on the asynchronous prior-revision cleanup path", async () => {
    const mock = mockSupabase();
    const before = { ...passport(), profile: { ...passport().profile, visibility: "public" as const } };
    const result = await savePassportChanges(mock.client, userId, before, {
      ...before, profile: { ...before.profile, bio: "Updated" },
    });

    expect(result.privacyPurge).toBeUndefined();
    expect(mock.bucket).not.toHaveBeenCalledWith("share-cards");
  });

  it("does not remove a committed stamp image when its later privacy purge fails", async () => {
    const mock = mockSupabase();
    const before = { ...passport(), profile: { ...passport().profile, visibility: "public" as const } };
    const next = {
      ...before,
      profile: { ...before.profile, visibility: "private" as const },
      visitedCountries: [{ countryCode: "JP", status: "visited" as const, visitYear: 2025 }],
      stamps: [stamp],
    };
    const result = await savePassportChanges(mock.client, userId, before, next);
    mock.failNextStorageList("Purge failed");

    await expect(result.privacyPurge?.()).rejects.toThrow("Purge failed");
    expect(mock.rpc).toHaveBeenCalledOnce();
    expect(mock.remove).not.toHaveBeenCalledWith([objectPath]);
  });

  it("does not overwrite provenance or privacy during an unrelated profile edit", async () => {
    const mock = mockSupabase();
    const before = { ...passport(), profile: { ...passport().profile, usernameSource: "email_alias" as const } };
    const next = { ...before, profile: {
      ...before.profile, bio: "Updated", usernameSource: null as unknown as "email_alias",
      visibility: null as unknown as "private", hideExactDates: null as unknown as boolean,
    } };
    await savePassportChanges(mock.client, userId, before, next);
    const [, payload] = mock.rpc.mock.calls[0];
    expect(payload.p_profile).toMatchObject({ bio: "Updated" });
    expect(payload.p_profile).not.toHaveProperty("username_source");
    expect(payload.p_profile).not.toHaveProperty("visibility");
    expect(payload.p_profile).not.toHaveProperty("hide_exact_dates");
  });

  it("awaits the reviewed copy upload before persisting just its private object path", async () => {
    const mock = mockSupabase();
    let finishUpload!: (result: { data: null; error: null }) => void;
    mock.upload.mockImplementationOnce(() => new Promise((resolve) => { finishUpload = resolve; }));
    const previous = passport();
    const save = savePassportChanges(mock.client, userId, previous, {
      ...previous,
      visitedCountries: [{ countryCode: "JP", status: "visited", visitYear: 2025 }],
      stamps: [stamp],
    });
    await vi.waitFor(() => expect(mock.upload).toHaveBeenCalledOnce());
    expect(mock.bucket).toHaveBeenCalledWith(STAMP_BUCKET);
    const [path, blob, options] = mock.upload.mock.calls[0];
    expect(path).toBe(objectPath);
    expect(await blob.text()).toBe("copy");
    expect(options).toEqual({ contentType: "image/png", upsert: true });
    expect(mock.rpc).not.toHaveBeenCalled();
    finishUpload({ data: null, error: null });
    await save;
    expect(mock.rpc).toHaveBeenCalledWith("save_passport_changes", expect.objectContaining({
      p_upserts: expect.objectContaining({
        visited_countries: [expect.objectContaining({ country_code: "JP", visit_year: 2025 })],
        stamps: [expect.objectContaining({ id: stampId, stamped_date: "2025-10-02", redacted_image_url: objectPath })],
      }),
    }));
  });

  it("rejects non-reviewed URLs and removes uploaded objects if the atomic save fails", async () => {
    const mock = mockSupabase();
    const previous = passport();
    await expect(savePassportChanges(mock.client, userId, previous, {
      ...previous, stamps: [{ ...stamp, redactedImageUrl: "https://example.test/original.png" }],
    })).rejects.toThrow("A reviewed stamp image is required");
    expect(mock.upload).not.toHaveBeenCalled();
    mock.rpc.mockResolvedValueOnce({ data: null, error: new Error("RPC failed") });
    await expect(savePassportChanges(mock.client, userId, previous, {
      ...previous, stamps: [stamp],
    })).rejects.toThrow("RPC failed");
    expect(mock.requests.some(({ url, body }) =>
      url.endsWith("/storage/v1/object/stamps-redacted") && body?.includes(objectPath),
    )).toBe(true);
  });

  it("removes unreferenced owner-scoped stamp and memory photos after the atomic delete", async () => {
    const memoryId = "0aaa0000-0000-4000-8000-000000000003";
    const memoryPath = `${userId}/memory.jpg`;
    const memory: Memory = {
      id: memoryId, serialNumber: 1, title: "Kyoto", placeName: "Kyoto", countryCode: "JP", note: "", photoUrl: memoryPath,
    };
    const previous = { ...passport(), stamps: [{ ...stamp, redactedImageUrl: "https://signed.test/stamp" }], memories: [memory] };
    const mock = mockSupabase({
      profiles: [{ id: userId, share_card_revision: null, share_card_data_version: "version" }],
      stamps: [{ id: stampId, profile_id: userId, redacted_image_url: objectPath }],
      memories: [{ id: memoryId, profile_id: userId, photo_url: memoryPath }],
    });

    const result = await savePassportChanges(mock.client, userId, previous, { ...previous, stamps: [], memories: [] });
    await result.mediaCleanup;

    expect(mock.requests.some(({ url, body }) =>
      url.endsWith("/storage/v1/object/stamps-redacted") && body?.includes(objectPath),
    )).toBe(true);
    expect(mock.requests.some(({ url, body }) =>
      url.endsWith("/storage/v1/object/memories-photos") && body?.includes(memoryPath),
    )).toBe(true);
  });

  it("keeps referenced owner photos and static memory images intact", async () => {
    const secondStampId = "0aaa0000-0000-4000-8000-000000000003";
    const memoryId = "0aaa0000-0000-4000-8000-000000000004";
    const sharedPath = `${userId}/shared.png`;
    const keptStamp = { ...stamp, id: secondStampId, redactedImageUrl: "https://signed.test/second" };
    const memory: Memory = {
      id: memoryId, serialNumber: 1, title: "Kyoto", placeName: "Kyoto", countryCode: "JP", note: "",
      photoUrl: "/assets/samples/kyoto.jpg",
    };
    const previous = {
      ...passport(),
      stamps: [{ ...stamp, redactedImageUrl: "https://signed.test/first" }, keptStamp],
      memories: [memory],
    };
    const mock = mockSupabase({
      profiles: [{ id: userId, share_card_revision: null, share_card_data_version: "version" }],
      stamps: [
        { id: stampId, profile_id: userId, redacted_image_url: sharedPath },
        { id: secondStampId, profile_id: userId, redacted_image_url: sharedPath },
      ],
      memories: [{ id: memoryId, profile_id: userId, photo_url: memory.photoUrl }],
    });

    const result = await savePassportChanges(mock.client, userId, previous, { ...previous, stamps: [keptStamp], memories: [] });
    await result.mediaCleanup;

    expect(mock.requests.some(({ url }) => url.includes("/storage/v1/object/") && !url.includes("/list/"))).toBe(false);
  });

  it("reports photo-cleanup failure without failing the passport deletion", async () => {
    const previous = { ...passport(), stamps: [{ ...stamp, redactedImageUrl: "https://signed.test/stamp" }] };
    const mock = mockSupabase({
      profiles: [{ id: userId, share_card_revision: null, share_card_data_version: "version" }],
      stamps: [{ id: stampId, profile_id: userId, redacted_image_url: objectPath }],
    });
    mock.failNextStorageRemove("Storage removal denied");

    const result = await savePassportChanges(mock.client, userId, previous, { ...previous, stamps: [] });

    expect(await result.mediaCleanup).toBe(true);
    expect(await result.retryMediaCleanup()).toBe(false);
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
    const [, payload] = mock.rpc.mock.calls[0];
    const rows = payload.p_upserts && (payload.p_upserts as Record<string, unknown>).journey_legs as unknown[];
    expect(rows).toEqual([expect.objectContaining({
      arrival_date: "2025-10-03", scheduled_departure_time: "12:50",
    })]);

    const read = mockSupabase({
      profiles: [{ id: userId }],
      journey_legs: (rows as Record<string, unknown>[]).map((row) => ({ ...row, profile_id: userId })),
    });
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
      id: "0aaa0000-0000-4000-8000-000000000004", countryCode: "PR", kind: "generated", direction: "entry",
      portOfEntry: "PR", yearOnly: 2025,
    };
    const mock = mockSupabase();
    mock.rpc.mockResolvedValueOnce({ data: null, error: new Error("duplicate flight") });

    await expect(savePassportChanges(mock.client, userId, previous, {
      ...previous,
      legs: [leg],
      visitedCountries: [{ countryCode: "PR", status: "visited", visitYear: 2025 }],
      stamps: [generatedStamp],
    })).rejects.toThrow("duplicate flight");

    expect(mock.rpc).toHaveBeenCalledOnce();
    expect(mock.rpc).toHaveBeenCalledWith("save_passport_changes", expect.objectContaining({
      p_upserts: expect.objectContaining({
        journey_legs: [expect.objectContaining({ external_id: "same-flight" })],
        visited_countries: [expect.objectContaining({ country_code: "PR" })],
        stamps: [expect.objectContaining({ id: "0aaa0000-0000-4000-8000-000000000004" })],
      }),
    }));
    expect(mock.insert).not.toHaveBeenCalled();
    expect(mock.upsert).not.toHaveBeenCalled();
  });

  it("retries a failed atomic import with the same database-safe flight and stamp IDs", async () => {
    const previous = passport();
    const next = {
      ...previous,
      legs: [{ id: "0aaa0000-0000-4000-8000-000000000003", mode: "flight" as const, originCode: "MIA",
        destinationCode: "SJU", departureDate: "2025-10-02", distanceKm: 0, source: "flighty" as const,
        externalId: "same-flight" }],
      visitedCountries: [{ countryCode: "PR", status: "visited" as const, visitYear: 2025 }],
      stamps: [{ id: "0aaa0000-0000-4000-8000-000000000004", countryCode: "PR", kind: "generated" as const,
        direction: "entry" as const, portOfEntry: "PR", yearOnly: 2025 }],
    };
    const mock = mockSupabase();
    mock.rpc.mockResolvedValueOnce({ data: null, error: new Error("temporary transaction failure") });

    await expect(savePassportChanges(mock.client, userId, previous, next)).rejects.toThrow("temporary transaction failure");
    await savePassportChanges(mock.client, userId, previous, next);

    expect(mock.rpc).toHaveBeenCalledTimes(2);
    expect(mock.rpc.mock.calls[1][1]).toEqual(mock.rpc.mock.calls[0][1]);
  });

  it("deletes removed flight legs only from the owning profile", async () => {
    const leg: JourneyLeg = {
      id: stampId, mode: "flight", originCode: "SFO", destinationCode: "NRT", distanceKm: 8222,
      departureDate: "2025-10-02", source: "manual",
    };
    const previous = { ...passport(), legs: [leg] };
    const mock = mockSupabase();

    await savePassportChanges(mock.client, userId, previous, { ...previous, legs: [] });

    const [, payload] = mock.rpc.mock.calls[0];
    expect(payload.p_deletes).toMatchObject({ journey_legs: [leg.id] });
    expect(mock.deleteRows).not.toHaveBeenCalled();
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

describe("memory photos", () => {
  const memoryId = "0aaa0000-0000-4000-8000-0000000000aa";
  const picked = "data:image/webp;base64,UklGRg==";
  const goldenGate = (photoUrl?: string): Memory => ({
    id: memoryId, serialNumber: 1, title: "Golden Gate bridge", placeName: "San Francisco", countryCode: "US", note: "", photoUrl,
  });
  const upsertedMemories = (mock: ReturnType<typeof mockSupabase>) =>
    ((mock.rpc.mock.calls.at(-1)?.[1].p_upserts as Record<string, Record<string, unknown>[]>).memories);

  it("keeps a picked photo through save and reload, stored as a path rather than base64", async () => {
    const rows: Record<string, unknown[]> = {
      profiles: [{ id: userId, username: "traveller", display_name: "Traveller", home_country_code: "US" }],
    };
    const mock = mockSupabase(rows);
    const previous = passport();
    const result = await savePassportChanges(mock.client, userId, previous, { ...previous, memories: [goldenGate(picked)] });

    const [path, blob, options] = mock.upload.mock.calls[0];
    expect(mock.bucket).toHaveBeenCalledWith("memories-photos");
    expect(path).toMatch(new RegExp(`^${userId}/memories/${memoryId}-[0-9a-f]{12}\\.webp$`));
    expect(blob.type).toBe("image/webp");
    expect(options).toEqual({ contentType: "image/webp", upsert: true });
    const [row] = upsertedMemories(mock);
    expect(row.photo_url).toBe(path);
    expect(String(row.photo_url)).not.toContain("base64");
    expect(result.uploadedMemoryPhotos).toEqual([{ id: memoryId, from: picked, path }]);

    // Reload from the row the save wrote.
    rows.memories = [{ ...row, profile_id: userId }];
    const reloaded = await loadOwnedPassport(mock.client, userId);
    expect(reloaded?.memories[0]).toMatchObject({ title: "Golden Gate bridge", photoUrl: path });
    expect(memoryPhotoSrc(reloaded?.memories[0].photoUrl))
      .toBe(`https://supabase.test/storage/v1/object/public/memories-photos/${path}`);
  });

  it("moves an untouched legacy base64 photo to storage on the next save", async () => {
    const legacy = goldenGate("data:image/jpeg;base64,/9j/4AAQ");
    const previous = { ...passport(), memories: [legacy] };
    const mock = mockSupabase();
    await savePassportChanges(mock.client, userId, previous, { ...previous, profile: { ...previous.profile, bio: "Hello" } });
    const [row] = upsertedMemories(mock);
    expect(row.id).toBe(memoryId);
    expect(row.photo_url).toMatch(new RegExp(`^${userId}/memories/${memoryId}-[0-9a-f]{12}\\.jpg$`));
  });

  it("deletes the old file when a photo is replaced or removed", async () => {
    const oldPath = `${userId}/memories/${memoryId}-000000000000.webp`;
    for (const nextPhoto of [picked, undefined]) {
      const previous = { ...passport(), memories: [goldenGate(oldPath)] };
      const mock = mockSupabase({ memories: [{ id: memoryId, profile_id: userId, photo_url: "something-else" }] });
      const result = await savePassportChanges(mock.client, userId, previous, { ...previous, memories: [goldenGate(nextPhoto)] });
      await result.mediaCleanup;
      expect(mock.requests.some(({ url, body }) =>
        url.endsWith("/storage/v1/object/memories-photos") && body?.includes(oldPath))).toBe(true);
    }
  });

  it("does not save the memory when its photo upload fails", async () => {
    const mock = mockSupabase();
    mock.upload.mockResolvedValueOnce({ data: null, error: new Error("Storage unavailable") });
    const previous = passport();
    await expect(savePassportChanges(mock.client, userId, previous, { ...previous, memories: [goldenGate(picked)] }))
      .rejects.toBeInstanceOf(MemoryPhotoUploadError);
    expect(mock.rpc).not.toHaveBeenCalled();
  });
});
