import { createPublicCompareClient, loadPublicComparePassport } from "@/lib/public-compare";

export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "private, no-store" };
const usernamePattern = /^[a-z0-9_]{2,30}$/;

export async function GET(request: Request) {
  const username = new URL(request.url).searchParams.get("username")?.trim().toLowerCase().replace(/^@/, "") ?? "";
  if (!usernamePattern.test(username)) return Response.json({ error: "Passport not found." }, { status: 404, headers });

  const client = createPublicCompareClient();
  if (!client) return Response.json({ error: "Passport lookup is unavailable." }, { status: 503, headers });
  try {
    const passport = await loadPublicComparePassport(client, username);
    return passport
      ? Response.json(passport, { headers })
      : Response.json({ error: "Passport not found." }, { status: 404, headers });
  } catch {
    return Response.json({ error: "Passport lookup is unavailable." }, { status: 503, headers });
  }
}
