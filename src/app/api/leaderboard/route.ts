import { publicLeaderboardEntries } from "@/lib/public-leaderboard";

export async function GET() {
  try {
    return Response.json(await publicLeaderboardEntries(), {
      headers: { "Cache-Control": "public, s-maxage=15, stale-while-revalidate=15" },
    });
  } catch {
    return Response.json({ error: "Public rankings could not be loaded. Please try again." }, { status: 503 });
  }
}
