import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { revalidatePath, revalidateTag } from "next/cache";

export async function authenticatedCacheClient(request: Request): Promise<{ client: SupabaseClient; userId: string } | null> {
  const token = request.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!token || !url || !key) return null;
  const client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: { user }, error } = await client.auth.getUser(token);
  return error || !user ? null : { client, userId: user.id };
}

export async function invalidateChangedPublicPassport(client: SupabaseClient) {
  const { data: changed, error } = await client.rpc("claim_public_cache_revalidation");
  if (error) throw error;
  if (!changed) return;
  revalidateTag("public-leaderboards");
  revalidateTag("public-cards");
  revalidatePath("/api/leaderboard");
}
