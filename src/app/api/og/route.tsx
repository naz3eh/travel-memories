import fs from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/og";
import { DEMO_PROFILES, DEMO_SAM_DATA } from "@/lib/demo-data";
import { getCountryByCode } from "@/lib/countries";
import { calculateTravellerScore } from "@/lib/scoring";

export const runtime = "nodejs";

type CardFormat = "og" | "square" | "story";

const PUBLIC_DIR = path.join(process.cwd(), "public");

let cachedAssets: {
  frauncesItalic: Buffer;
  frauncesBold: Buffer;
  manropeSemiBold: Buffer;
  manropeBold: Buffer;
  plexMono: Buffer;
  stampWatermarks: string[];
  mascots: Record<string, string>;
} | null = null;

function toSvgDataUri(absPath: string): string {
  const raw = fs.readFileSync(absPath);
  return `data:image/svg+xml;base64,${raw.toString("base64")}`;
}

function loadOgAssets() {
  if (cachedAssets) return cachedAssets;

  const font = (name: string) => fs.readFileSync(path.join(PUBLIC_DIR, "fonts", "og", name));

  const stampFiles = [
    "01-japan.svg",
    "02-portugal.svg",
    "03-nepal.svg",
    "05-iceland.svg",
  ];
  const stampWatermarks = stampFiles.map((f) =>
    toSvgDataUri(path.join(PUBLIC_DIR, "assets", "stamps", f)),
  );

  const mascotDir = path.join(PUBLIC_DIR, "assets", "mascots");
  const mascots: Record<string, string> = {};
  for (const file of fs.readdirSync(mascotDir)) {
    if (file.endsWith(".svg")) {
      const id = file.replace(/\.svg$/, "");
      mascots[id] = toSvgDataUri(path.join(mascotDir, file));
    }
  }

  cachedAssets = {
    frauncesItalic: font("fraunces-italic-500.ttf"),
    frauncesBold: font("fraunces-bold-700.ttf"),
    manropeSemiBold: font("manrope-600.ttf"),
    manropeBold: font("manrope-700.ttf"),
    plexMono: font("ibm-plex-mono-400.ttf"),
    stampWatermarks,
    mascots,
  };
  return cachedAssets;
}

function estimatePercentiles(score: number): { homePct: number; worldPct: number } {
  if (score >= 4000) return { homePct: 1, worldPct: 1 };
  if (score >= 1500) return { homePct: 2, worldPct: 5 };
  if (score >= 1000) return { homePct: 4, worldPct: 9 };
  if (score >= 500) return { homePct: 11, worldPct: 19 };
  if (score >= 200) return { homePct: 24, worldPct: 36 };
  return { homePct: 48, worldPct: 62 };
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawUser = (searchParams.get("username") || "demo").toLowerCase().replace(/^@/, "");
  const rawFormat = searchParams.get("format");
  const format: CardFormat =
    rawFormat === "story" ? "story" : rawFormat === "square" ? "square" : "og";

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
  const clampText = (val: string | null, fallback: string, maxLen = 64) => {
    const clean = (val || "").trim();
    return clean ? clean.slice(0, maxLen) : fallback;
  };

  const displayName = clampText(searchParams.get("name"), passport.profile.displayName, 40);
  const firstName = displayName.split(/\s+/)[0] || passport.profile.username;
  const tier = clampText(searchParams.get("tier"), computed.tier, 28);
  const className = clampText(searchParams.get("class"), computed.travellerClass.name, 40);
  const classId = clampText(searchParams.get("classId"), computed.travellerClass.id, 32);
  const tagline = clampText(searchParams.get("tagline"), computed.travellerClass.oneLiner, 64);
  const visitedCount = clampNum(searchParams.get("countries"), computed.visitedCount, 250);
  const continentsCount = clampNum(searchParams.get("continents"), computed.continentsCount, 7);
  const defaultRealStamps = passport.stamps.filter((s) => s.kind === "real").length;
  const realStampsCount = clampNum(
    searchParams.get("stamps"),
    defaultRealStamps,
    999,
  );
  const totalPoints = clampNum(searchParams.get("points"), computed.total, 999999);

  const homeCountry = getCountryByCode(passport.profile.homeCountryCode);
  const homeName = clampText(searchParams.get("home"), homeCountry?.name || "India", 28);
  const est = estimatePercentiles(totalPoints);
  const homePct = clampNum(searchParams.get("homePct"), est.homePct, 99);
  const worldPct = clampNum(searchParams.get("worldPct"), est.worldPct, 99);
  const isDemo = rawUser === "demo" || rawUser === "maya";
  const percentileLine =
    visitedCount > 0
      ? `Top ${homePct}% in ${homeName} · Top ${worldPct}% worldwide`
      : "First stamp ready · 0% of the world";

  const assets = loadOgAssets();
  const mascotSrc = assets.mascots[classId] || assets.mascots["ink-collector"];

  const dims: Record<CardFormat, { width: number; height: number }> = {
    og: { width: 1200, height: 630 },
    square: { width: 1080, height: 1080 },
    story: { width: 1080, height: 1920 },
  };
  const { width, height } = dims[format];
  const isWide = format === "og";
  const isStory = format === "story";
  const padX = isWide ? 56 : 68;
  const padY = isWide ? 42 : isStory ? 84 : 60;
  const serialBadge = `${firstName.toUpperCase()} / ${String(visitedCount).padStart(3, "0")}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#FCF5E8",
          color: "#202D48",
          padding: `${padY}px ${padX}px`,
          border: "2px solid #E9DAC4",
          position: "relative",
          overflow: "hidden",
          fontFamily: "Manrope",
        }}
      >
        {/* Faded stamp scatter watermarks on warm paper */}
        <img
          src={assets.stampWatermarks[0]}
          alt=""
          width={240}
          height={240}
          style={{
            position: "absolute",
            top: isWide ? 90 : 180,
            left: isWide ? 140 : 90,
            opacity: 0.085,
            transform: "rotate(-15deg)",
          }}
        />
        <img
          src={assets.stampWatermarks[1]}
          alt=""
          width={230}
          height={230}
          style={{
            position: "absolute",
            top: isWide ? 120 : 210,
            right: isWide ? 110 : 75,
            opacity: 0.08,
            transform: "rotate(14deg)",
          }}
        />
        <img
          src={assets.stampWatermarks[2]}
          alt=""
          width={200}
          height={200}
          style={{
            position: "absolute",
            bottom: isWide ? 95 : 220,
            left: isWide ? 420 : 120,
            opacity: 0.065,
            transform: "rotate(11deg)",
          }}
        />
        <img
          src={assets.stampWatermarks[3]}
          alt=""
          width={210}
          height={210}
          style={{
            position: "absolute",
            bottom: isWide ? 85 : 250,
            right: isWide ? 240 : 110,
            opacity: 0.065,
            transform: "rotate(-12deg)",
          }}
        />

        {/* Top bar: Fraunces italic wordmark (plain text, no trailing dot) + serial */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            width: "100%",
          }}
        >
          <div
            style={{
              display: "flex",
              fontFamily: "FrauncesItalic",
              fontStyle: "italic",
              fontWeight: 500,
              fontSize: isWide ? 28 : 34,
              color: "#202D48",
              letterSpacing: "-0.02em",
            }}
          >
            Travel Memories
          </div>
          <div
            style={{
              display: "flex",
              fontFamily: "IBMPlexMono",
              fontSize: isWide ? 15 : 18,
              letterSpacing: "0.14em",
              color: "#52607A",
            }}
          >
            {serialBadge}
          </div>
        </div>

        {/* Main Identity + Mascot */}
        <div
          style={{
            display: "flex",
            flexDirection: isStory ? "column" : "row",
            justifyContent: "space-between",
            alignItems: isStory ? "center" : "center",
            gap: isStory ? 44 : 28,
            width: "100%",
            marginTop: isWide ? 8 : 20,
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: isStory ? "center" : "flex-start",
              textAlign: isStory ? "center" : "left",
              maxWidth: isWide ? 740 : isStory ? 920 : 610,
            }}
          >
            <div
              style={{
                display: "flex",
                fontFamily: "IBMPlexMono",
                fontSize: isWide ? 14 : 18,
                letterSpacing: "0.16em",
                color: "#BD503E",
                textTransform: "uppercase",
              }}
            >
              {`${firstName.toUpperCase()}’S TRAVELLER CLASS`}
            </div>
            <div
              style={{
                display: "flex",
                fontFamily: "FrauncesBold",
                fontWeight: 700,
                fontSize: isWide ? 76 : isStory ? 92 : 76,
                lineHeight: 0.98,
                letterSpacing: "-0.035em",
                color: "#202D48",
                marginTop: 14,
              }}
            >
              {className}
            </div>
            <div
              style={{
                display: "flex",
                fontFamily: "Manrope",
                fontWeight: 600,
                fontSize: isWide ? 20 : 26,
                color: "#43516C",
                marginTop: 16,
              }}
            >
              {tagline}
            </div>
          </div>

          <img
            src={mascotSrc}
            alt={className}
            width={isWide ? 225 : isStory ? 340 : 270}
            height={isWide ? 225 : isStory ? 340 : 270}
          />
        </div>

        {/* Prominent Percentile Row */}
        <div
          style={{
            display: "flex",
            justifyContent: isWide ? "flex-start" : "center",
            alignItems: "center",
            width: "100%",
            marginTop: isWide ? 10 : 24,
            fontFamily: "Manrope",
            fontWeight: 700,
            fontSize: isWide ? 34 : isStory ? 44 : 38,
            letterSpacing: "-0.025em",
            color: "#202D48",
          }}
        >
          {percentileLine}
        </div>

        {/* Divider + Score & Three Stats */}
        <div
          style={{
            display: "flex",
            flexDirection: isWide ? "row" : "column",
            justifyContent: "space-between",
            alignItems: "center",
            gap: isWide ? 32 : 36,
            borderTop: "1.5px solid rgba(184, 163, 137, 0.4)",
            paddingTop: isWide ? 22 : 36,
            width: "100%",
          }}
        >
          {/* Score + Tier */}
          <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
            <div
              style={{
                display: "flex",
                fontFamily: "Manrope",
                fontWeight: 700,
                fontSize: isWide ? 82 : isStory ? 116 : 96,
                lineHeight: 0.95,
                letterSpacing: "-0.045em",
                color: "#202D48",
              }}
            >
              {totalPoints.toLocaleString("en-US")}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <div
                style={{
                  display: "flex",
                  fontFamily: "IBMPlexMono",
                  fontSize: isWide ? 12 : 15,
                  letterSpacing: "0.14em",
                  color: "#5C6981",
                  textTransform: "uppercase",
                }}
              >
                TRAVELLER SCORE
              </div>
              <div
                style={{
                  display: "flex",
                  fontFamily: "Manrope",
                  fontWeight: 600,
                  fontSize: isWide ? 22 : 28,
                  color: "#202D48",
                }}
              >
                {`${tier} class`}
              </div>
            </div>
          </div>

          {/* Three Stats */}
          <div
            style={{
              display: "flex",
              justifyContent: isWide ? "flex-end" : "space-around",
              width: isWide ? "auto" : "100%",
              gap: isWide ? 48 : 36,
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", alignItems: isWide ? "flex-start" : "center" }}>
              <div
                style={{
                  display: "flex",
                  fontFamily: "Manrope",
                  fontWeight: 700,
                  fontSize: isWide ? 38 : 48,
                  color: "#202D48",
                }}
              >
                {String(visitedCount)}
              </div>
              <div
                style={{
                  display: "flex",
                  fontFamily: "Manrope",
                  fontWeight: 600,
                  fontSize: isWide ? 14 : 18,
                  color: "#5C6981",
                }}
              >
                countries
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", alignItems: isWide ? "flex-start" : "center" }}>
              <div
                style={{
                  display: "flex",
                  fontFamily: "Manrope",
                  fontWeight: 700,
                  fontSize: isWide ? 38 : 48,
                  color: "#202D48",
                }}
              >
                {String(continentsCount)}
              </div>
              <div
                style={{
                  display: "flex",
                  fontFamily: "Manrope",
                  fontWeight: 600,
                  fontSize: isWide ? 14 : 18,
                  color: "#5C6981",
                }}
              >
                continents
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", alignItems: isWide ? "flex-start" : "center" }}>
              <div
                style={{
                  display: "flex",
                  fontFamily: "Manrope",
                  fontWeight: 700,
                  fontSize: isWide ? 38 : 48,
                  color: "#202D48",
                }}
              >
                {String(realStampsCount)}
              </div>
              <div
                style={{
                  display: "flex",
                  fontFamily: "Manrope",
                  fontWeight: 600,
                  fontSize: isWide ? 14 : 18,
                  color: "#5C6981",
                }}
              >
                real stamps
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            width: "100%",
            paddingTop: isWide ? 10 : 18,
          }}
        >
          <div
            style={{
              display: "flex",
              fontFamily: "Manrope",
              fontWeight: 700,
              fontSize: isWide ? 18 : 22,
              color: "#202D48",
            }}
          >
            {`travelmemories.com/@${passport.profile.username}`}
          </div>
          <div
            style={{
              display: "flex",
              fontFamily: "IBMPlexMono",
              fontSize: isWide ? 13 : 16,
              letterSpacing: "0.14em",
              color: "#7C8699",
              textTransform: "uppercase",
            }}
          >
            {isDemo ? "DEMO RESULT" : visitedCount > 0 ? "EST. RANKING" : "TRAVEL PASSPORT"}
          </div>
        </div>
      </div>
    ),
    {
      width,
      height,
      fonts: [
        {
          name: "FrauncesItalic",
          data: assets.frauncesItalic,
          style: "italic",
          weight: 500,
        },
        {
          name: "FrauncesBold",
          data: assets.frauncesBold,
          style: "normal",
          weight: 700,
        },
        {
          name: "Manrope",
          data: assets.manropeSemiBold,
          style: "normal",
          weight: 600,
        },
        {
          name: "Manrope",
          data: assets.manropeBold,
          style: "normal",
          weight: 700,
        },
        {
          name: "IBMPlexMono",
          data: assets.plexMono,
          style: "normal",
          weight: 400,
        },
      ],
    },
  );
}
