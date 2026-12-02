import { publicLeaderboardEntries } from "@/lib/public-leaderboard";

export const dynamic = "force-static";
export const revalidate = 600;

export async function GET() {
  const requestId = crypto.randomUUID();
  try {
    return Response.json(await publicLeaderboardEntries(), {
      headers: { "Cache-Control": "public, max-age=0, must-revalidate", "X-Request-ID": requestId },
    });
  } catch (error) {
    const cause = error as { code?: string; message?: string; details?: string; hint?: string };
    console.error("Public leaderboard read failed", { requestId, operation: "leaderboard-regeneration",
      code: cause.code, message: cause.message?.slice(0, 500), details: cause.details?.slice(0, 500),
      hint: cause.hint?.slice(0, 500) });
    // Throw instead of returning a 503: Next retries failed ISR regeneration
    // and continues serving the last successful public snapshot.
    throw error;
  }
}
