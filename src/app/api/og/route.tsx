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
  manropeRegular: Buffer;
  manropeSemiBold: Buffer;
  manropeBold: Buffer;
  plexMono: Buffer;
  stampWatermarks: string[];
  realStamps: string[];
  paperGrain: string;
  mascots: Record<string, string>;
} | null = null;

function toSvgDataUri(absPath: string): string {
  const raw = fs.readFileSync(absPath);
  return `data:image/svg+xml;base64,${raw.toString("base64")}`;
}

function loadOgAssets() {
  if (cachedAssets) return cachedAssets;

  const font = (name: string) => fs.readFileSync(path.join(PUBLIC_DIR, "fonts", "og", name));

  const stampFiles = ["02-portugal.svg", "03-nepal.svg"];
  const stampWatermarks = stampFiles.map((f) =>
    toSvgDataUri(path.join(PUBLIC_DIR, "assets", "stamps", f)),
  );

  const ogDir = path.join(PUBLIC_DIR, "assets", "og");
  const toDataUri = (file: string, mime: string) =>
    `data:${mime};base64,${fs.readFileSync(path.join(ogDir, file)).toString("base64")}`;
  const realStamps = ["japan-exit-real.jpg", "japan-entry-real.jpg"].map((f) =>
    toDataUri(f, "image/jpeg"),
  );
  const paperGrain = toDataUri("paper-grain.png", "image/png");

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
    manropeRegular: font("manrope-400.ttf"),
    manropeSemiBold: font("manrope-600.ttf"),
    manropeBold: font("manrope-700.ttf"),
    plexMono: font("ibm-plex-mono-400.ttf"),
    stampWatermarks,
    realStamps,
    paperGrain,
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
  const realStampsCount = clampNum(
    searchParams.get("stamps"),
    computed.stampedCountriesCount,
    250,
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
      ? [`Top ${homePct}% in ${homeName}`, `Top ${worldPct}% worldwide`]
      : ["First stamp ready", "0% of the world"];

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
  const sz = {
    og: {
      padX: 56, padY: 44, wordmark: 28, small: 11, className: 72, classWidth: 520,
      tagline: 15, percentile: 34, score: 112, tier: 16, statNum: 30, statLabel: 11,
      url: 15, mascot: 222,
    },
    square: {
      padX: 64, padY: 60, wordmark: 32, small: 12, className: 82, classWidth: 520,
      tagline: 17, percentile: 44, score: 116, tier: 19, statNum: 40, statLabel: 13,
      url: 17, mascot: 262,
    },
    story: {
      padX: 80, padY: 84, wordmark: 42, small: 15, className: 110, classWidth: 760,
      tagline: 26, percentile: 62, score: 150, tier: 26, statNum: 54, statLabel: 17,
      url: 24, mascot: 400,
    },
  }[format];
  const serialBadge = `${firstName.toUpperCase()} / ${String(visitedCount).padStart(3, "0")}`;
  const ink = "#202D48";
  const muted = "#6B7488";
  const mono = {
    display: "flex",
    fontFamily: "IBMPlexMono",
    fontSize: sz.small,
    letterSpacing: "0.16em",
    textTransform: "uppercase" as const,
  };

  const watermark = (
    src: string,
    w: number,
    pos: Record<string, number>,
    rotate: number,
    opacity: number,
  ) => (
    <img
      src={src}
      alt=""
      width={w}
      height={w}
      style={{
        position: "absolute",
        ...pos,
        opacity,
        objectFit: "contain",
        transform: `rotate(${rotate}deg)`,
      }}
    />
  );

  const watermarks = isStory
    ? [
        watermark(assets.realStamps[0], 320, { top: 220, right: 110 }, 12, 0.1),
        watermark(assets.realStamps[1], 340, { top: 880, left: 150 }, -14, 0.08),
        watermark(assets.stampWatermarks[0], 260, { top: 600, right: 120 }, 10, 0.07),
      ]
    : isWide
      ? [
          watermark(assets.realStamps[0], 260, { top: 80, left: 150 }, -14, 0.09),
          watermark(assets.stampWatermarks[0], 230, { top: 100, right: 150 }, 16, 0.09),
        ]
      : [
          watermark(assets.realStamps[0], 270, { top: 140, left: 120 }, -14, 0.09),
          watermark(assets.stampWatermarks[0], 250, { top: 190, right: 90 }, 16, 0.09),
        ];

  const wordmark = (
    <div
      style={{
        display: "flex",
        fontFamily: "FrauncesItalic",
        fontStyle: "italic",
        fontWeight: 500,
        fontSize: sz.wordmark,
        color: ink,
        letterSpacing: "-0.02em",
      }}
    >
      Travel Memories
    </div>
  );

  const identity = (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: isStory ? "center" : "flex-start",
        textAlign: isStory ? "center" : "left",
        maxWidth: sz.classWidth,
      }}
    >
      <div style={{ ...mono, color: "#BD503E" }}>{`${firstName.toUpperCase()}’S TRAVELLER CLASS`}</div>
      <div
        style={{
          display: "flex",
          justifyContent: isStory ? "center" : "flex-start",
          fontFamily: "FrauncesBold",
          fontWeight: 700,
          fontSize: sz.className,
          lineHeight: 0.98,
          letterSpacing: "-0.03em",
          color: ink,
          marginTop: isStory ? 28 : 16,
        }}
      >
        {className}
      </div>
      <div
        style={{
          display: "flex",
          fontFamily: "Manrope",
          fontWeight: 400,
          fontSize: sz.tagline,
          color: "#43516C",
          marginTop: isStory ? 30 : 18,
        }}
      >
        {tagline}
      </div>
    </div>
  );

  const mascot = (
    <img
      src={mascotSrc}
      alt={className}
      width={sz.mascot}
      height={sz.mascot}
      style={{ marginRight: isWide ? 54 : isStory ? 0 : 36 }}
    />
  );

  const percentile = (
    <div
      style={{
        display: "flex",
        flexDirection: isStory ? "column" : "row",
        justifyContent: isWide ? "flex-start" : "center",
        alignItems: "center",
        width: "100%",
        fontFamily: "Manrope",
        fontWeight: 700,
        fontSize: sz.percentile,
        lineHeight: 1.2,
        letterSpacing: "-0.025em",
        color: ink,
      }}
    >
      {isStory ? (
        percentileLine.map((line) => (
          <div key={line} style={{ display: "flex" }}>
            {line}
          </div>
        ))
      ) : (
        `${percentileLine[0]} · ${percentileLine[1]}`
      )}
    </div>
  );

  const stat = (value: number, label: string) => (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: isWide ? "flex-start" : "center",
        gap: isWide ? 4 : 8,
        minWidth: isWide ? 76 : 0,
      }}
    >
      <div
        style={{
          display: "flex",
          fontFamily: "Manrope",
          fontWeight: 600,
          fontSize: sz.statNum,
          letterSpacing: "-0.03em",
          color: ink,
        }}
      >
        {String(value)}
      </div>
      <div
        style={{
          display: "flex",
          fontFamily: "Manrope",
          fontWeight: 400,
          fontSize: sz.statLabel,
          color: muted,
        }}
      >
        {label}
      </div>
    </div>
  );

  const score = (
    <div style={{ display: "flex", alignItems: "center", gap: isWide ? 16 : 24 }}>
      <div
        style={{
          display: "flex",
          fontFamily: "Manrope",
          fontWeight: 600,
          fontSize: sz.score,
          lineHeight: 1,
          letterSpacing: "-0.04em",
          color: ink,
        }}
      >
        {totalPoints.toLocaleString("en-US")}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: isStory ? 14 : 8 }}>
        <div style={{ ...mono, color: "#5C6981", fontSize: Math.round(sz.small * 0.85) }}>
          TRAVELLER SCORE
        </div>
        <div
          style={{
            display: "flex",
            fontFamily: "Manrope",
            fontWeight: 400,
            fontSize: sz.tier,
            color: "#2E3F66",
          }}
        >
          {`${tier} class`}
        </div>
      </div>
    </div>
  );

  const stats = (
    <div
      style={{
        display: "flex",
        justifyContent: isWide ? "flex-end" : "space-between",
        width: isWide ? "auto" : "100%",
        padding: isWide ? 0 : isStory ? "0 40px" : "0 70px",
        gap: isWide ? 44 : 0,
        marginRight: isWide ? 18 : 0,
      }}
    >
      {stat(visitedCount, "countries")}
      {stat(continentsCount, "continents")}
      {stat(realStampsCount, "real stamps")}
    </div>
  );

  const url = (
    <div style={{ display: "flex", fontFamily: "Manrope", fontWeight: 600, fontSize: sz.url, color: ink }}>
      {`travelmemories.com/@${passport.profile.username}`}
    </div>
  );
  const footerTag = (
    <div style={{ ...mono, color: "#7C8699", fontSize: Math.round(sz.small * 0.85) }}>
      {isDemo ? "DEMO RESULT" : visitedCount > 0 ? "EST. RANKING" : "TRAVEL PASSPORT"}
    </div>
  );
  const divider = (
    <div style={{ display: "flex", width: "100%", height: 1.5, backgroundColor: "rgba(184, 163, 137, 0.4)" }} />
  );

  const column = {
    display: "flex",
    flexDirection: "column" as const,
    justifyContent: "space-between",
    width: "100%",
    height: "100%",
  };
  const body = isStory ? (
    <div style={column}>
      <div style={{ display: "flex", justifyContent: "center", width: "100%" }}>{wordmark}</div>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: "100%", gap: 44 }}>
        {mascot}
        {identity}
      </div>
      {percentile}
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: "100%", gap: 56 }}>
        {divider}
        {score}
        {stats}
      </div>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: "100%", gap: 22 }}>
        {url}
        {footerTag}
      </div>
    </div>
  ) : (
    <div style={column}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%" }}>
        {wordmark}
        <div style={{ ...mono, color: "#52607A" }}>{serialBadge}</div>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%" }}>
        {identity}
        {mascot}
      </div>
      {percentile}
      <div
        style={{
          display: "flex",
          flexDirection: isWide ? "row" : "column",
          justifyContent: "space-between",
          alignItems: "center",
          width: "100%",
          gap: isWide ? 32 : 44,
          borderTop: "1.5px solid rgba(184, 163, 137, 0.4)",
          paddingTop: isWide ? 18 : 40,
        }}
      >
        {score}
        {stats}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%" }}>
        {url}
        {footerTag}
      </div>
    </div>
  );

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
          backgroundImage: `url(${assets.paperGrain})`,
          backgroundRepeat: "repeat",
          backgroundSize: "200px 200px",
          color: ink,
          padding: `${sz.padY}px ${sz.padX}px`,
          border: "2px solid #E9DAC4",
          position: "relative",
          overflow: "hidden",
          fontFamily: "Manrope",
        }}
      >
        {watermarks}
        {body}
      </div>
    ),
    {
      width,
      height,
      fonts: [
        { name: "FrauncesItalic", data: assets.frauncesItalic, style: "italic", weight: 500 },
        { name: "FrauncesBold", data: assets.frauncesBold, style: "normal", weight: 700 },
        { name: "Manrope", data: assets.manropeRegular, style: "normal", weight: 400 },
        { name: "Manrope", data: assets.manropeSemiBold, style: "normal", weight: 600 },
        { name: "Manrope", data: assets.manropeBold, style: "normal", weight: 700 },
        { name: "IBMPlexMono", data: assets.plexMono, style: "normal", weight: 400 },
      ],
    },
  );
}
