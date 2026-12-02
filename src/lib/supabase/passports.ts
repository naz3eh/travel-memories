import type { SupabaseClient } from "@supabase/supabase-js";
import { retireStoredCard } from "@/lib/retire-share-card";
import type { JourneyLeg, Memory, Profile, Stamp, TravellerPassportData, VisitedCountry } from "@/lib/types";

export const STAMP_BUCKET = "stamps-redacted";
const MEMORY_BUCKET = "memories-photos";
const SIGNED_URL_SECONDS = 3600;
const PAGE_SIZE = 1000;

type Row = Record<string, unknown>;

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
  "id", "username", "displayName", "homeCountryCode", "bio", "coverColor", "visibility", "countTerritories",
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

async function insertReviewedStamp(client: SupabaseClient, userId: string, stamp: Stamp) {
  const copy = /^data:image\/(png|webp|jpeg);base64,([A-Za-z0-9+/=]+)$/.exec(stamp.redactedImageUrl ?? "");
  if (!copy) throw new Error("A reviewed stamp image is required.");
  const [, format, encoded] = copy;
  const mime = `image/${format}`;
  const body = new Blob([Uint8Array.from(atob(encoded), (byte) => byte.charCodeAt(0))], { type: mime });
  const path = `${userId}/${stamp.id}.${imageExtensions[format]}`;
  const bucket = client.storage.from(STAMP_BUCKET);
  check(await bucket.upload(path, body, { contentType: mime, upsert: false }));
  try {
    check(await client.from("stamps").insert({
      ...stamps.write(stamp), profile_id: userId, redacted_image_url: path,
      is_hidden: stamp.isHidden ?? false, ink_verified: false,
    }));
  } catch (error) {
    await bucket.remove([path]).catch(() => undefined);
    throw error;
  }
}

async function saveRows<T>(
  client: SupabaseClient,
  table: string,
  userId: string,
  before: T[],
  after: T[],
  key: (item: T) => string,
  row: (item: T) => Row,
  keyColumn = "id",
  onConflict = keyColumn,
) {
  const beforeByKey = new Map(before.map((item) => [key(item), item]));
  const afterKeys = new Set(after.map(key));
  const deleted = [...beforeByKey.keys()].filter((id) => !afterKeys.has(id));
  const updated = after.filter((item) => beforeByKey.get(key(item)) !== item);
  if (updated.length) {
    check(await client.from(table).upsert(updated.map((item) => ({
      ...row(item), profile_id: userId,
    })), { onConflict }));
  }
  if (deleted.length) check(await client.from(table).delete().eq("profile_id", userId).in(keyColumn, deleted));
}

function isOwnedStoragePath(path: unknown, userId: string): path is string {
  if (typeof path !== "string" || !path.startsWith(`${userId}/`)) return false;
  return path.split("/").slice(1).every((segment) =>
    segment.length > 0 && segment !== "." && segment !== ".." && !segment.includes("\\") && !/%2f|%5c|%2e/i.test(segment),
  );
}

function removedIds<T>(before: T[], after: T[], key: (item: T) => string) {
  const afterIds = new Set(after.map(key));
  return before.filter((item) => !afterIds.has(key(item))).map(key);
}

async function getDeletedPhotoPaths(
  client: SupabaseClient,
  userId: string,
  table: "stamps" | "memories",
  column: "redacted_image_url" | "photo_url",
  ids: string[],
) {
  if (!ids.length) return [];
  const rows = check(await client.from(table).select(column).eq("profile_id", userId).in("id", ids)) as Row[];
  return rows.flatMap((row) => isOwnedStoragePath(row[column], userId) ? [row[column] as string] : []);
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
  mediaCleanupFailed: boolean;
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
  const previousMemories = previous?.memories ?? [];
  let mediaCleanupFailed = false;
  const [stampPhotoPaths, memoryPhotoPaths] = await Promise.all([
    getDeletedPhotoPaths(client, userId, "stamps", "redacted_image_url",
      removedIds(previousStamps, next.stamps, (item) => item.id)).catch(() => {
      mediaCleanupFailed = true;
      return [];
    }),
    getDeletedPhotoPaths(client, userId, "memories", "photo_url",
      removedIds(previousMemories, next.memories, (item) => item.id)).catch(() => {
      mediaCleanupFailed = true;
      return [];
    }),
  ]);
  const published = previous
    ? check(await client.from("profiles").select("share_card_revision").eq("id", userId).maybeSingle())
    : null;
  const profile = profiles.write(next.profile);
  if (!previous) check(await client.from("profiles").insert(profile));
  else if (next.profile !== previous.profile) {
    const before = profiles.write(previous.profile);
    const patch = Object.fromEntries(Object.entries(profile).filter(([key, value]) => key !== "id" && value !== before[key]));
    const privacy = Object.fromEntries(Object.entries(patch).filter(([key]) =>
      ["visibility", "leaderboard_opt_in", "leaderboard_consent_version", "hide_exact_dates"].includes(key)));
    if (Object.keys(privacy).length) {
      const { data: { session } } = await client.auth.getSession();
      if (!session || session.user.id !== userId) throw new Error("Sign in to the passport owner's account to change privacy settings.");
      const response = await fetch("/api/profile/privacy", {
        method: "POST",
        headers: { Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json",
          "X-Passport-Owner": userId },
        body: JSON.stringify(privacy),
      });
      if (!response.ok) {
        const body = (await response.text()).slice(0, 500);
        console.error("Privacy save failed", { status: response.status, body,
          requestId: response.headers.get("x-request-id"), countryCode: next.profile.homeCountryCode });
        throw new Error("Privacy settings could not be saved. Please try again.");
      }
      for (const key of Object.keys(privacy)) delete patch[key];
    }
    if (Object.keys(patch).length) check(await client.from("profiles").update(patch).eq("id", userId));
  }
  const knownStampIds = new Set(previousStamps.map((stamp) => stamp.id));
  const newReviewedStamps = next.stamps.filter((stamp) => stamp.kind === "real" && !knownStampIds.has(stamp.id));
  const newReviewedIds = new Set(newReviewedStamps.map((stamp) => stamp.id));
  await saveRows(client, "visited_countries", userId, previous?.visitedCountries ?? [], next.visitedCountries,
    (item) => item.countryCode, (item) => ({ ...countries.write(item), is_hidden: item.isHidden ?? false }),
    "country_code", "profile_id,country_code");
  await saveRows(client, "stamps", userId, previousStamps, next.stamps.filter((stamp) => !newReviewedIds.has(stamp.id)),
    (item) => item.id, (item) => ({ ...stamps.write(item), is_hidden: item.isHidden ?? false, ink_verified: item.inkVerified ?? false }));
  for (const stamp of newReviewedStamps) await insertReviewedStamp(client, userId, stamp);
  await saveRows(client, "memories", userId, previousMemories, next.memories,
    (item) => item.id, (item) => ({ ...memories.write(item), is_hidden: item.isHidden ?? false }));
  await saveRows(client, "journey_legs", userId, previous?.legs ?? [], next.legs,
    (item) => item.id, (item) => ({ ...legs.write(item), is_hidden: item.isHidden ?? false }));
  await saveRows(client, "land_borders", userId, previous?.landBorders ?? [], next.landBorders,
    (item) => item.id, (item) => ({ ...borders.write(item), is_hidden: item.isHidden ?? false }));
  mediaCleanupFailed = await removeUnreferencedPhotos(client, userId, STAMP_BUCKET,
    "stamps", "redacted_image_url", stampPhotoPaths) || mediaCleanupFailed;
  mediaCleanupFailed = await removeUnreferencedPhotos(client, userId, MEMORY_BUCKET,
    "memories", "photo_url", memoryPhotoPaths) || mediaCleanupFailed;
  // Data is already committed and its old publication pointer invalidated.
  // Origin cleanup must not turn a successful insert into a retry/duplicate.
  await retireStoredCard(client, userId, published?.share_card_revision).catch(error =>
    console.error("Passport saved; previous share-card cleanup failed", error));
  const saved = check(await client.from("profiles").select("share_card_data_version").eq("id", userId).maybeSingle());
  return { shareCardDataVersion: saved?.share_card_data_version as string | undefined, mediaCleanupFailed };
}
