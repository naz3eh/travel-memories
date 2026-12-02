import { authenticatedCacheClient, invalidateChangedPublicPassport } from "@/lib/public-cache-revalidation";

// Privacy writes and cache withdrawal finish in the SAME server request. Closing
// the browser after the write no longer drops a separate invalidation request.
export async function POST(request: Request) {
  const owner = await authenticatedCacheClient(request);
  if (!owner) return new Response(null, { status: 401 });
  const { client, userId } = owner;
  if (request.headers.get("x-passport-owner") !== userId) return new Response(null, { status: 403 });
  const patch: unknown = await request.json().catch(() => null);
  const allowed = ["visibility", "leaderboard_opt_in", "leaderboard_consent_version"];
  if (!patch || typeof patch !== "object" || Array.isArray(patch) ||
      Object.keys(patch).length === 0 || Object.keys(patch).some(key => !allowed.includes(key))) {
    return new Response("Invalid privacy settings.", { status: 400 });
  }
  const values = patch as Record<string, unknown>;
  if (("visibility" in values && !["public", "unlisted", "private"].includes(String(values.visibility))) ||
      ("leaderboard_opt_in" in values && typeof values.leaderboard_opt_in !== "boolean") ||
      ("leaderboard_consent_version" in values && ![null, 0, 1].includes(values.leaderboard_consent_version as null | number))) {
    return new Response("Invalid privacy settings.", { status: 400 });
  }
  // RLS and the verified Bearer token limit the update to the authenticated owner.
  const { data, error } = await client.from("profiles").update(values).eq("id", userId).select("id").maybeSingle();
  if (error) throw error;
  if (!data) return new Response(null, { status: 404 });
  await invalidateChangedPublicPassport(client);
  return new Response(null, { status: 204 });
}
