import { publicLeaderboardEntries } from "@/lib/public-leaderboard";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return Response.json(await publicLeaderboardEntries(), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return Response.json({ error: "Public rankings could not be loaded. Please try again." }, {
      status: 503, headers: { "Cache-Control": "no-store" },
    });
  }
}
