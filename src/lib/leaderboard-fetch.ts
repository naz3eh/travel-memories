import type { LeaderboardEntry } from "./demo-data";

/** One retry for transient public leaderboard failures; retain diagnostics. */
export async function fetchLeaderboard(signal?: AbortSignal, countryCode?: string): Promise<LeaderboardEntry[]> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await fetch("/api/leaderboard", { signal });
    if (response.ok) return await response.json() as LeaderboardEntry[];
    const body = (await response.text()).slice(0, 500);
    console.warn("Public rankings request failed", { path: "/api/leaderboard", countryCode,
      requestId: response.headers.get("x-request-id"), status: response.status, body, attempt: attempt + 1 });
    if (attempt === 0 && (response.status >= 500 || response.status === 429)) {
      await new Promise(resolve => setTimeout(resolve, 250));
      continue;
    }
    throw new Error(`Rankings unavailable (HTTP ${response.status}): ${body}`);
  }
  throw new Error("Rankings unavailable after retry.");
}
