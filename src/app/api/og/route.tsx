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
  const computed = calculateTravellerScore(passport);

  const clampNum = (val: string | null, fallback: number, max = 999999) => {
    if (val === null || val === "") return fallback;
    const n = Number(val);
    return Number.isFinite(n) && n >= 0 && n <= max ? n : fallback;
  };
  const clampText = (val: string | null, fallback: string, maxLen = 48) => {
    const clean = (val || "").trim();
    return clean ? clean.slice(0, maxLen) : fallback;
  };

  const displayName = clampText(searchParams.get("name"), passport.profile.displayName, 48);
  const tier = clampText(searchParams.get("tier"), computed.tier, 28);
  const className = clampText(searchParams.get("class"), computed.travellerClass.name, 36);
  const visitedCount = clampNum(searchParams.get("countries"), computed.visitedCount, 250);
  const stampedCountriesCount = clampNum(searchParams.get("stamps"), computed.stampedCountriesCount, 250);
  const totalPoints = clampNum(searchParams.get("points"), computed.total, 999999);
  const worldPercent = clampNum(searchParams.get("world"), computed.worldPercent, 100);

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
            {tier}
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
            {className}
          </div>
          <div style={{ display: "flex", fontSize: format === "story" ? 84 : 68, lineHeight: 1.05 }}>
            {displayName}
          </div>
          <div style={{ display: "flex", fontSize: 28, color: "#DCEAF2", fontFamily: "monospace" }}>
            {`${visitedCount} countries · ${stampedCountriesCount} ink countries · ${totalPoints} pts`}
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
          <span>{`travelmemories.com/@${passport.profile.username}`}</span>
          <span>{`${worldPercent}% OF THE WORLD`}</span>
        </div>
      </div>
    ),
    { width, height },
  );
}
