import { NextRequest, NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { resolvePostSignIn } from "@/lib/post-sign-in";
import { safeNextPath } from "@/lib/auth-routing";

/** GIS sets the SSR session cookie; this route chooses the verified owner's destination. */
export async function GET(request: NextRequest) {
  const next = safeNextPath(request.nextUrl.searchParams.get("next"));
  try {
    const client = await createServerSupabase();
    if (!client) throw new Error("Sign-in unavailable");
    const { data: { user }, error } = await client.auth.getUser();
    if (error || !user) throw error ?? new Error("Sign in again");
    return NextResponse.redirect(new URL(await resolvePostSignIn(client, user, next), request.url));
  } catch {
    const destination = new URL("/onboarding?auth=unavailable", request.url);
    if (next) destination.searchParams.set("next", next);
    return NextResponse.redirect(destination);
  }
}
