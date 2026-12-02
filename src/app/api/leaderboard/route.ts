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
    // Throw instead of returning a 503: Next retries failed ISR regeneration
    // and continues serving the last successful public snapshot.
    throw error;
  }
}
