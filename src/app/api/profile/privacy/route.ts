import { revalidatePath, revalidateTag } from "next/cache";
import { authenticatedCacheClient } from "@/lib/public-cache-revalidation";
import { retireAllStoredCards } from "@/lib/retire-share-card";

export const maxDuration = 60;

async function privacyRequest(request: Request, write: boolean) {
  const requestId = crypto.randomUUID();
  const headers = { "Cache-Control": "private, no-store", "X-Request-ID": requestId };
  let countryCode: string | null = null;
  try {
  const owner = await authenticatedCacheClient(request);
  if (!owner) return new Response(null, { status: 401, headers });
  const { client, userId } = owner;
  // The client ID is only a stale-session guard, never authorization.
  // All database reads/writes use the ID from the VERIFIED Bearer token.
  if (request.headers.get("x-passport-owner") !== userId) return new Response(null, { status: 403, headers });
  const { data: current, error: readError } = await client.from("profiles").select("*").eq("id", userId).maybeSingle();
  if (readError) throw readError;
  if (!current) return new Response(null, { status: 404, headers });
  countryCode = current.home_country_code;
  if (!write) return Response.json(current, { headers });
  const patch: unknown = await request.json().catch(() => null);
  const allowed = ["visibility", "leaderboard_opt_in", "leaderboard_consent_version", "hide_exact_dates"];
  if (!patch || typeof patch !== "object" || Array.isArray(patch) ||
      Object.keys(patch).length === 0 || Object.keys(patch).some(key => !allowed.includes(key))) {
    return new Response("Invalid privacy settings.", { status: 400, headers });
  }
  const values = patch as Record<string, unknown>;
  if (("visibility" in values && !["public", "unlisted", "private"].includes(String(values.visibility))) ||
      (["leaderboard_opt_in", "hide_exact_dates"].some(key => key in values && typeof values[key] !== "boolean")) ||
      ("leaderboard_consent_version" in values && ![null, 0, 1].includes(values.leaderboard_consent_version as null | number))) {
    return new Response("Invalid privacy settings.", { status: 400, headers });
  }
  // RLS and the verified Bearer token limit the update to the authenticated owner.
  const { error } = await client.from("profiles").update(values).eq("id", userId);
  if (error) throw error;
  // Never put a privacy restriction behind cache claims or background timers.
  // Withdraw cached readers before cleanup, even if Storage needs a retry.
  revalidateTag("public-leaderboards");
  revalidateTag("public-cards");
  revalidatePath("/api/leaderboard");
  await retireAllStoredCards(client, userId);
  return new Response(null, { status: 204, headers });
  } catch (error) {
    const cause = error as { code?: string; message?: string; details?: string; hint?: string; status?: number };
    console.error("Passport privacy request failed", {
      requestId, operation: write ? "privacy-write" : "privacy-read", countryCode,
      status: cause.status ?? 503, code: cause.code, message: cause.message?.slice(0, 500),
      details: cause.details?.slice(0, 500), hint: cause.hint?.slice(0, 500),
    });
    return Response.json({ error: "Privacy settings could not be loaded or saved.", requestId }, { status: 503, headers });
  }
}

export function GET(request: Request) { return privacyRequest(request, false); }
export function POST(request: Request) { return privacyRequest(request, true); }
