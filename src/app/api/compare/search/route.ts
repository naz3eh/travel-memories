import { createPublicCompareClient, searchPublicCompareCandidates } from "@/lib/public-compare";
import { isPassportHandle } from "@/lib/passport-handle";

export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams.get("q")?.trim().toLowerCase().replace(/^@/, "") ?? "";
  if (!isPassportHandle(query)) return Response.json([], { headers });

  const client = createPublicCompareClient();
  if (!client) return Response.json({ error: "Search is unavailable." }, { status: 503, headers });
  try {
    return Response.json(await searchPublicCompareCandidates(client, query), { headers });
  } catch {
    return Response.json({ error: "Search is unavailable." }, { status: 503, headers });
  }
}
