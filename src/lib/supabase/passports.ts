import { createClient as createSupabaseClient, type SupabaseClient, type SupabaseClientOptions } from "@supabase/supabase-js";
import { retireAllStoredCards, retireStoredCard } from "@/lib/retire-share-card";
import type { JourneyLeg, Memory, Profile, Stamp, TravellerPassportData, VisitedCountry } from "@/lib/types";
import { getSupabaseConfiguration } from "./environment";
import {
  isImageDataUrl, MEMORY_PHOTO_BUCKET, memoryPhotoPath, parseImageDataUrl, type UploadedMemoryPhoto,
} from "@/lib/memory-photo";

export const STAMP_BUCKET = "stamps-redacted";
const MEMORY_BUCKET = MEMORY_PHOTO_BUCKET;
const SIGNED_URL_SECONDS = 3600;
const PAGE_SIZE = 1000;

type Row = Record<string, unknown>;
const unusedRealtimeTransport = class {} as unknown as NonNullable<
  NonNullable<SupabaseClientOptions<"public">["realtime"]>["transport"]
>;

function createOwnerBoundClient(accessToken: string): SupabaseClient {
  const configuration = getSupabaseConfiguration();
  if (!configuration) throw new Error("Supabase is not configured.");
  return createSupabaseClient(configuration.url, configuration.anonKey, {
    accessToken: async () => accessToken,
    realtime: { transport: unusedRealtimeTransport },
  });
}

async function runOwnerPrivacyCleanup(ownerId: string, accessToken: string) {
  const client = createOwnerBoundClient(accessToken);
  const [purge, revalidation] = await Promise.allSettled([
    retireAllStoredCards(client, ownerId),
    (async () => {
      const response = await fetch("/api/cache/revalidate", {
        method: "POST",
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!response.ok) throw new Error("Public pages could not be refreshed.");
    })(),
  ]);
  if (purge.status === "rejected") throw purge.reason;
  if (revalidation.status === "rejected") throw revalidation.reason;
}

function columns<T>(fields: readonly (keyof T & string)[]) {
  const mapped = fields.map((field) => [field, field.replace(/[A-Z]/g, (c) => "_" + c.toLowerCase())] as const);
  return {
    read: (row: Row): T => Object.fromEntries(
      mapped.filter(([, col]) => row[col] != null).map(([field, col]) => [field, row[col]]),
    ) as T,
    write: (data: T): Row => Object.fromEntries(mapped.map(([field, col]) => [col, data[field] ?? null])),
  };
}

const profiles = columns<Profile>([
  "id", "username", "usernameSource", "displayName", "homeCountryCode", "bio", "coverColor", "visibility", "countTerritories",
  "hideExactDates", "leaderboardOptIn", "leaderboardConsentVersion", "preferredAlbumView", "themeMode",
]);
const countries = columns<VisitedCountry>(["countryCode", "visitYear", "status", "isHidden"]);
const stamps = columns<Stamp>([
  "id", "countryCode", "kind", "direction", "portOfEntry", "stampedDate", "yearOnly",
  "templateId", "inkColor", "inkVerified", "isHidden", "notes",
]);
const memories = columns<Memory>([
  "id", "serialNumber", "title", "placeName", "countryCode", "visitedDate", "note", "photoUrl", "isHidden",
]);
const legs = columns<JourneyLeg>([
  "id", "journeyId", "mode", "originCode", "originName", "originCountryCode", "originLat", "originLng",
  "destinationCode", "destinationName", "destinationCountryCode", "destinationLat", "destinationLng",
  "divertedToCode", "carrierCode", "carrierName", "serviceNumber", "equipment", "registration", "distanceKm",
  "durationMin", "departureDate", "departureTime", "scheduledDepartureTime", "arrivalDate", "arrivalTime",
  "seat", "seatType", "cabinClass",
  "reason", "notes", "externalId", "source", "isHidden",
]);
const borders = columns<TravellerPassportData["landBorders"][number]>([
  "id", "countryA", "countryB", "crossedDate", "crossingName", "isHidden",
]);

function check<T>(result: { data: T; error: unknown }): T {
  if (result.error) throw result.error;
  return result.data;
}

async function loadOwnedRows(client: SupabaseClient, table: string, userId: string) {
  const rows: Row[] = [];
  let count: number | null = null;
  for (;;) {
    const from = rows.length;
    const result = await client.from(table)
      .select("*", from === 0 ? { count: "exact" } : undefined)
      .eq("profile_id", userId)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, from + PAGE_SIZE - 1);
    const page = check(result);
    if (!page?.length) return rows;
    rows.push(...page);
    if (from === 0) count = result.count;
    if (count !== null && rows.length >= count) return rows;
  }
}

export async function loadOwnedPassport(client: SupabaseClient, userId: string): Promise<TravellerPassportData | null> {
  const { data: { session } } = await client.auth.getSession();
  if (!session || session.user.id !== userId) throw new Error("Account changed while loading your passport.");
  const response = await fetch("/api/profile/privacy", {
    headers: { Authorization: `Bearer ${session.access_token}`, "X-Passport-Owner": userId }, cache: "no-store",
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("Your account profile could not be loaded.");
  const row = await response.json() as Row;
  if (!row) return null;
  const [countryRows, stampRows, memoryRows, legRows, borderRows] = await Promise.all(
    ["visited_countries", "stamps", "memories", "journey_legs", "land_borders"].map((table) =>
      loadOwnedRows(client, table, userId),
    ),
  );
  const stampPaths = stampRows.flatMap((stamp) => {
    const path = stamp.redacted_image_url;
    return typeof path === "string" && path.startsWith(`${userId}/`) ? [path] : [];
  });
  const signedUrls = stampPaths.length
    ? check(await client.storage.from(STAMP_BUCKET).createSignedUrls(stampPaths, SIGNED_URL_SECONDS))
    : [];
  const signedByPath = new Map<string, string>(
    signedUrls?.flatMap(({ path, signedUrl }) => path && signedUrl ? [[path, signedUrl]] : []),
  );
  return {
    profile: { ...profiles.read(row), bio: typeof row.bio === "string" ? row.bio : "",
      shareCardRevision: typeof row.share_card_revision === "string" ? row.share_card_revision : undefined,
      shareCardDataVersion: typeof row.share_card_data_version === "string" ? row.share_card_data_version : undefined },
    visitedCountries: countryRows.map(countries.read),
    stamps: stampRows.map((stamp) => ({
      ...stamps.read(stamp),
      portOfEntry: typeof stamp.port_of_entry === "string" ? stamp.port_of_entry : "",
      redactedImageUrl: typeof stamp.redacted_image_url === "string" ? signedByPath.get(stamp.redacted_image_url) : undefined,
    })),
    memories: memoryRows.map((memory) => ({ ...memories.read(memory), note: typeof memory.note === "string" ? memory.note : "" })),
    legs: legRows.map(legs.read),
    landBorders: borderRows.map(borders.read),
  };
}

const imageExtensions: Record<string, string> = { png: "png", webp: "webp", jpeg: "jpg" };

async function uploadReviewedStamp(client: SupabaseClient, userId: string, stamp: Stamp) {
  const copy = /^data:image\/(png|webp|jpeg);base64,([A-Za-z0-9+/=]+)$/.exec(stamp.redactedImageUrl ?? "");
  if (!copy) throw new Error("A reviewed stamp image is required.");
  const [, format, encoded] = copy;
  const mime = `image/${format}`;
  const body = new Blob([Uint8Array.from(atob(encoded), (byte) => byte.charCodeAt(0))], { type: mime });
  const path = `${userId}/${stamp.id}.${imageExtensions[format]}`;
  const bucket = client.storage.from(STAMP_BUCKET);
  check(await bucket.upload(path, body, { contentType: mime, upsert: true }));
  return path;
}

export class MemoryPhotoUploadError extends Error {
  constructor(cause: unknown) {
    super("A memory photo couldn't be uploaded.", { cause });
    this.name = "MemoryPhotoUploadError";
  }
}

/** Upload a memory's processed (or legacy) data-URL photo; returns its storage path. */
async function uploadMemoryPhoto(client: SupabaseClient, userId: string, memory: Memory): Promise<UploadedMemoryPhoto> {
  const from = memory.photoUrl!;
  const image = parseImageDataUrl(from);
  // Never store base64: an unreadable legacy value is dropped rather than persisted.
  if (!image) return { id: memory.id, from, path: undefined };
  const path = memoryPhotoPath(userId, memory.id, image.bytes, image.extension);
  check(await client.storage.from(MEMORY_BUCKET)
    .upload(path, new Blob([image.bytes], { type: image.mime }), { contentType: image.mime, upsert: true }));
  return { id: memory.id, from, path };
}

function changedRows<T>(
  before: T[],
  after: T[],
  key: (item: T) => string,
  row: (item: T) => Row,
) {
  const beforeByKey = new Map(before.map((item) => [key(item), item]));
  const afterKeys = new Set(after.map(key));
  return {
    upserts: after.filter((item) => beforeByKey.get(key(item)) !== item).map(row),
    deletes: [...beforeByKey.keys()].filter((id) => !afterKeys.has(id)),
  };
}

function removesPublicRows<T extends { isHidden?: boolean }>(
  before: T[],
  after: T[],
  key: (item: T) => string,
) {
  const afterByKey = new Map(after.map((item) => [key(item), item]));
  return before.some((item) => {
    const next = afterByKey.get(key(item));
    return !next || (item.isHidden !== true && next.isHidden === true);
  });
}

function requiresStoredCardPurge(previous: TravellerPassportData | undefined, next: TravellerPassportData) {
  if (!previous) return false;
  const nextProfile = next.profile;
  return nextProfile.visibility !== "public"
    || nextProfile.leaderboardOptIn === false
    || nextProfile.hideExactDates === true
    || removesPublicRows(previous.visitedCountries, next.visitedCountries, (item) => item.countryCode)
    || removesPublicRows(previous.stamps, next.stamps, (item) => item.id)
    || removesPublicRows(previous.memories, next.memories, (item) => item.id)
    || removesPublicRows(previous.legs, next.legs, (item) => item.id)
    || removesPublicRows(previous.landBorders, next.landBorders, (item) => item.id);
}

function isOwnedStoragePath(path: unknown, userId: string): path is string {
  if (typeof path !== "string" || !path.startsWith(`${userId}/`)) return false;
  return path.split("/").slice(1).every((segment) =>
    segment.length > 0 && segment !== "." && segment !== ".." && !segment.includes("\\") && !/%2f|%5c|%2e/i.test(segment),
  );
}

async function removeUnreferencedPhotos(
  client: SupabaseClient,
  userId: string,
  bucketName: string,
  table: "stamps" | "memories",
  column: "redacted_image_url" | "photo_url",
  paths: string[],
) {
  let failed = false;
  for (const path of new Set(paths)) {
    if (!isOwnedStoragePath(path, userId)) continue;
    try {
      const references = check(await client.from(table).select("id")
        .eq("profile_id", userId).eq(column, path).limit(1)) as Row[];
      if (references.length) continue;
      check(await client.storage.from(bucketName).remove([path]));
    } catch {
      failed = true;
    }
  }
  return failed;
}

export interface PassportSaveResult {
  shareCardDataVersion?: string;
  /** Data-URL memory photos now stored in the bucket (path undefined when an unreadable legacy value was dropped). */
  uploadedMemoryPhotos: UploadedMemoryPhoto[];
  mediaCleanup: Promise<boolean>;
  retryMediaCleanup: () => Promise<boolean>;
  privacyPurge?: (accessToken?: string) => Promise<void>;
}

export async function savePassportChanges(
  client: SupabaseClient,
  userId: string,
  previous: TravellerPassportData | undefined,
  next: TravellerPassportData,
): Promise<PassportSaveResult> {
  if (next.profile.id !== userId || (previous && previous.profile.id !== userId)) {
    throw new Error("Only the owner can edit this passport.");
  }
  const previousStamps = previous?.stamps ?? [];
  const profileRow = (profile: Profile) => {
    const row = profiles.write(profile);
    if (profile.usernameSource == null) delete row.username_source;
    if (profile.visibility == null) delete row.visibility;
    if (profile.leaderboardOptIn == null) delete row.leaderboard_opt_in;
    if (profile.leaderboardConsentVersion == null) delete row.leaderboard_consent_version;
    if (profile.hideExactDates == null) delete row.hide_exact_dates;
    return row;
  };
  const profile = profileRow(next.profile);
  const privacyPurgeRequired = requiresStoredCardPurge(previous, next);
  let profilePatch: Row | null = null;
  if (!previous) profilePatch = Object.fromEntries(Object.entries(profile).filter(([key]) => key !== "id"));
  else {
    const before = profileRow(previous.profile);
    const patch = Object.fromEntries(Object.entries(profile).filter(([key, value]) => key !== "id" && value !== before[key]));
    if (Object.keys(patch).length) profilePatch = patch;
  }
  const knownStampIds = new Set(previousStamps.map((stamp) => stamp.id));
  const newReviewedStamps = next.stamps.filter((stamp) => stamp.kind === "real" && !knownStampIds.has(stamp.id));
  const uploadedPaths: string[] = [];
  const uploadedMemoryPhotos: UploadedMemoryPhoto[] = [];
  let committed = false;
  let cleanupClient = client;
  let ownerAccessToken: string | undefined;
  try {
    if (privacyPurgeRequired) {
      const { data: { session }, error } = await client.auth.getSession();
      if (error) throw error;
      if (!session || session.user.id !== userId) throw new Error("Only the owner can edit this passport.");
      ownerAccessToken = session.access_token;
      cleanupClient = createOwnerBoundClient(ownerAccessToken);
    }
    const uploads = await Promise.allSettled(newReviewedStamps.map((stamp) => uploadReviewedStamp(client, userId, stamp)));
    const uploadFailure = uploads.find((result) => result.status === "rejected");
    uploadedPaths.push(...uploads.flatMap((result) => result.status === "fulfilled" ? [result.value] : []));
    if (uploadFailure?.status === "rejected") throw uploadFailure.reason;

    // New photos and legacy base64 rows both arrive as data URLs; store them as files.
    const memoryUploads = await Promise.allSettled(next.memories.filter((memory) => isImageDataUrl(memory.photoUrl))
      .map((memory) => uploadMemoryPhoto(client, userId, memory)));
    uploadedMemoryPhotos.push(...memoryUploads.flatMap((result) => result.status === "fulfilled" ? [result.value] : []));
    const memoryUploadFailure = memoryUploads.find((result) => result.status === "rejected");
    if (memoryUploadFailure?.status === "rejected") throw new MemoryPhotoUploadError(memoryUploadFailure.reason);

    const uploadedByStampId = new Map(newReviewedStamps.map((stamp, index) => [stamp.id, uploadedPaths[index]]));
    const legsChanged = changedRows(previous?.legs ?? [], next.legs, (item) => item.id,
      (item) => ({ ...legs.write(item), is_hidden: item.isHidden ?? false }));
    const countriesChanged = changedRows(previous?.visitedCountries ?? [], next.visitedCountries,
      (item) => item.countryCode, (item) => ({ ...countries.write(item), is_hidden: item.isHidden ?? false }));
    const stampsChanged = changedRows(previousStamps, next.stamps, (item) => item.id, (item) => ({
      ...stamps.write(item), is_hidden: item.isHidden ?? false,
      ...(uploadedByStampId.has(item.id) ? { redacted_image_url: uploadedByStampId.get(item.id) } : {}),
    }));
    const uploadedByMemoryId = new Map(uploadedMemoryPhotos.map((upload) => [upload.id, upload.path]));
    const memoryRow = (item: Memory) => ({
      ...memories.write(item), is_hidden: item.isHidden ?? false,
      ...(uploadedByMemoryId.has(item.id) ? { photo_url: uploadedByMemoryId.get(item.id) ?? null } : {}),
    });
    const previousMemories = new Map((previous?.memories ?? []).map((item) => [item.id, item]));
    const memoriesChanged = changedRows(previous?.memories ?? [], next.memories, (item) => item.id, memoryRow);
    // An unchanged legacy row still gets its base64 replaced by the uploaded path.
    memoriesChanged.upserts.push(...next.memories
      .filter((item) => uploadedByMemoryId.has(item.id) && previousMemories.get(item.id) === item).map(memoryRow));
    const replacedMemoryPhotos = next.memories.flatMap((item) => {
      const before = previousMemories.get(item.id)?.photoUrl;
      const after = uploadedByMemoryId.has(item.id) ? uploadedByMemoryId.get(item.id) : item.photoUrl;
      return before && before !== after && isOwnedStoragePath(before, userId) ? [before] : [];
    });
    const bordersChanged = changedRows(previous?.landBorders ?? [], next.landBorders, (item) => item.id,
      (item) => ({ ...borders.write(item), is_hidden: item.isHidden ?? false }));

    const response = check(await client.rpc("save_passport_changes", {
      p_user_id: userId,
      p_profile: profilePatch,
      p_upserts: {
        journey_legs: legsChanged.upserts,
        visited_countries: countriesChanged.upserts,
        stamps: stampsChanged.upserts,
        memories: memoriesChanged.upserts,
        land_borders: bordersChanged.upserts,
      },
      p_deletes: {
        journey_legs: legsChanged.deletes,
        visited_countries: countriesChanged.deletes,
        stamps: stampsChanged.deletes,
        memories: memoriesChanged.deletes,
        land_borders: bordersChanged.deletes,
      },
    })) as Row;
    committed = true;
    const deletedStampPhotos = Array.isArray(response.deleted_stamp_photos)
      ? response.deleted_stamp_photos.filter((path): path is string => isOwnedStoragePath(path, userId)) : [];
    const deletedMemoryPhotos = [
      ...(Array.isArray(response.deleted_memory_photos)
        ? response.deleted_memory_photos.filter((path): path is string => isOwnedStoragePath(path, userId)) : []),
      ...replacedMemoryPhotos,
    ];
    const retryMediaCleanup = () => Promise.all([
      removeUnreferencedPhotos(cleanupClient, userId, STAMP_BUCKET, "stamps", "redacted_image_url", deletedStampPhotos),
      removeUnreferencedPhotos(cleanupClient, userId, MEMORY_BUCKET, "memories", "photo_url", deletedMemoryPhotos),
      (privacyPurgeRequired ? Promise.resolve() : retireStoredCard(cleanupClient, userId,
        typeof response.previous_share_card_revision === "string" ? response.previous_share_card_revision : undefined))
        .then(() => false).catch((error) => {
          console.error("Passport saved; previous share-card cleanup failed", error);
          return true;
        }),
    ]).then((results) => results.some(Boolean)).catch((error) => {
      console.error("Passport saved; media cleanup failed", error);
      return true;
    });
    return {
      shareCardDataVersion: typeof response.share_card_data_version === "string" ? response.share_card_data_version : undefined,
      uploadedMemoryPhotos,
      mediaCleanup: retryMediaCleanup(),
      retryMediaCleanup,
      privacyPurge: privacyPurgeRequired
        ? (accessToken = ownerAccessToken!) => runOwnerPrivacyCleanup(userId, accessToken)
        : undefined,
    };
  } catch (error) {
    if (!committed && uploadedPaths.length) {
      await cleanupClient.storage.from(STAMP_BUCKET).remove(uploadedPaths).catch(() => undefined);
    }
    const uploadedMemoryPaths = uploadedMemoryPhotos.flatMap((upload) => upload.path ? [upload.path] : []);
    if (!committed && uploadedMemoryPaths.length) {
      // Only files no saved memory points at (identical bytes reuse the same path).
      await removeUnreferencedPhotos(cleanupClient, userId, MEMORY_BUCKET, "memories", "photo_url", uploadedMemoryPaths)
        .catch(() => undefined);
    }
    throw error;
  }
}
