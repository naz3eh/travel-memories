import { createClient } from "@supabase/supabase-js";
import { revalidatePath, revalidateTag } from "next/cache";

export async function POST(request: Request) {
  const token = request.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!token || !url || !key) return new Response(null, { status: 401 });
  const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: { user }, error } = await client.auth.getUser(token);
  if (error || !user) return new Response(null, { status: 401 });
  revalidateTag("public-leaderboards");
  revalidateTag("public-cards");
  revalidatePath("/api/leaderboard");
  return new Response(null, { status: 204 });
}
