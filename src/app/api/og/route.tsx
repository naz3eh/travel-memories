import { ImageResponse } from "next/og";
import { DEMO_PROFILES, DEMO_SAM_DATA } from "@/lib/demo-data";
import { calculateTravellerScore } from "@/lib/scoring";

export const runtime = "edge";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawUser = (searchParams.get("username") || "demo").toLowerCase().replace(/^@/, "");
  const format = searchParams.get("format") === "story" ? "story" : "og";

  const passport = DEMO_PROFILES[rawUser] ?? {
    ...DEMO_SAM_DATA,
    profile: { ...DEMO_SAM_DATA.profile, username: rawUser, displayName: `@${rawUser}` },
  };
  const score = calculateTravellerScore(passport);

  const width = format === "story" ? 1080 : 1200;
  const height = format === "story" ? 1920 : 630;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#202D48",
          color: "#FCF8F2",
          padding: format === "story" ? "84px" : "60px",
          fontFamily: "serif",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ fontSize: format === "story" ? 44 : 34, fontStyle: "italic", color: "#FCF8F2" }}>
            Travel Memories
          </div>
          <div
            style={{
              backgroundColor: "#BD503E",
              color: "#FCF8F2",
              padding: "10px 22px",
              borderRadius: 999,
              fontSize: 20,
              fontFamily: "monospace",
              letterSpacing: "0.12em",
              textTransform: "uppercase",
            }}
          >
            {score.tier}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div
            style={{
              fontSize: 24,
              fontFamily: "monospace",
              letterSpacing: "0.14em",
              color: "#F3C9AD",
              textTransform: "uppercase",
            }}
          >
            {score.travellerClass.name}
          </div>
          <div style={{ fontSize: format === "story" ? 84 : 68, lineHeight: 1.05 }}>
            {passport.profile.displayName}
          </div>
          <div style={{ fontSize: 28, color: "#DCEAF2", fontFamily: "monospace" }}>
            {score.visitedCount} countries · {score.stampedCountriesCount} real stamps ·{" "}
            {score.total} pts
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "1px solid rgba(252,248,242,0.2)",
            paddingTop: 26,
            fontFamily: "monospace",
            fontSize: 22,
            color: "#F3C9AD",
          }}
        >
          <span>travelmemories.com/@{passport.profile.username}</span>
          <span>{score.worldPercent}% OF THE WORLD</span>
        </div>
      </div>
    ),
    { width, height },
  );
}
