import { NextRequest, NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const destination = new URL("/onboarding", request.url);
  const code = request.nextUrl.searchParams.get("code");
  const client = code ? await createServerSupabase() : null;
  const result = code && client ? await client.auth.exchangeCodeForSession(code) : null;
  destination.searchParams.set("confirmation", result && !result.error ? "confirmed" : "unavailable");
  return NextResponse.redirect(destination);
}
