import { NextRequest, NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/auth-routing";
import { resolvePostSignIn } from "@/lib/post-sign-in";

export async function GET(request: NextRequest) {
  const next = safeNextPath(request.nextUrl.searchParams.get("next"));
  try {
    const code = request.nextUrl.searchParams.get("code");
    const client = code ? await createServerSupabase() : null;
    if (!code || !client) throw new Error("Missing sign-in code");
    const result = await client.auth.exchangeCodeForSession(code);
    // An older Site-URL fallback may already have exchanged this one-use code
    // in the browser. Trust only the independently verified session below.
    const { data: { user }, error } = await client.auth.getUser();
    if (error || !user) throw error ?? result.error ?? new Error("Missing verified user");
    return NextResponse.redirect(new URL(await resolvePostSignIn(client, user, next), request.url));
  } catch {
    const destination = new URL("/onboarding", request.url);
    destination.searchParams.set("auth", "unavailable");
    if (next) destination.searchParams.set("next", next);
    return NextResponse.redirect(destination);
  }
}
