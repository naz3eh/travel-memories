import { createPublicCompareClient, searchPublicCompareCandidates } from "@/lib/public-compare";

export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "private, no-store" };
const usernamePattern = /^[a-z0-9_]{2,30}$/;

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams.get("q")?.trim().toLowerCase().replace(/^@/, "") ?? "";
  if (query.length < 2 || !usernamePattern.test(query)) return Response.json([], { headers });

  const client = createPublicCompareClient();
  if (!client) return Response.json({ error: "Search is unavailable." }, { status: 503, headers });
  try {
    return Response.json(await searchPublicCompareCandidates(client, query), { headers });
  } catch {
    return Response.json({ error: "Search is unavailable." }, { status: 503, headers });
  }
}
