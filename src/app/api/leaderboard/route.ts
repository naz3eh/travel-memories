import { publicLeaderboardEntries } from "@/lib/public-leaderboard";

export const dynamic = "force-static";
export const revalidate = 600;

export async function GET() {
  try {
    return Response.json(await publicLeaderboardEntries(), {
      headers: { "Cache-Control": "public, max-age=0, must-revalidate" },
    });
  } catch (error) {
    console.error("Public leaderboard read failed", error);
    return Response.json({ error: "Public rankings could not be loaded. Please try again." }, {
      status: 503, headers: { "Cache-Control": "no-store" },
    });
  }
}
