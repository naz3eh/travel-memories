import React from "react";
import { getCountryByCode } from "@/lib/countries";
import { getCabinTier } from "@/lib/scoring";
import { CARD_DIMENSIONS, getCardClass, type CardFormat, type CardSnapshot } from "@/lib/share-card";

export type CardArtworkAssets = {
  stampWatermarks: string[];
  realStamps: string[];
  paperGrain: string;
  homeFlag?: string;
  mascots: Record<string, string>;
};

export function shareCardArtwork(
  card: CardSnapshot,
  format: CardFormat,
  assets: CardArtworkAssets,
  percentiles?: { homePct: number; worldPct: number } | null,
) {
  const displayName = card.name;
  const firstName = displayName.split(/\s+/)[0] || card.username;
  const tier = getCabinTier(card.points, card.continents).tier;
  const travellerClass = getCardClass(card);
  const className = travellerClass.name;
  const classId = travellerClass.id;
  const tagline = travellerClass.oneLiner;
  const visitedCount = card.countries;
  const continentsCount = card.continents;
  const realStampsCount = card.stamps;
  const totalPoints = card.points;
  const home = getCountryByCode(card.homeCountryCode ?? "");
  const percentileLine = home && visitedCount > 0 && percentiles
    ? [`Top ${percentiles.homePct}% in ${home.name}`, `Top ${percentiles.worldPct}% worldwide`]
    : null;
  const mascotSrc = assets.mascots[classId] || assets.mascots["ink-collector"];

  const { width, height } = CARD_DIMENSIONS[format];
  // Scale the vector layout, not a raster, so higher-resolution exports keep
  // the approved type/mascot proportions rather than shrinking their content.
  const renderScale = width / (format === "og" ? 1200 : 1080);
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
  const night = card.theme === "night";
  const ink = night ? "#FFF0DB" : "#202D48";
  const muted = night ? "#C2CFD9" : "#566277";
  const accent = night ? "#F0BE9A" : "#A64130";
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
      <div style={{ ...mono, color: accent }}>{`${firstName.toUpperCase()}’S TRAVELLER CLASS`}</div>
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
          color: muted,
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

  const percentile = percentileLine ? (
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
      {assets.homeFlag ? <img src={assets.homeFlag} alt="" width={isStory ? 46 : 34} height={isStory ? 34 : 26}
        style={{ marginRight: 8, borderRadius: 2 }} /> : null}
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
  ) : null;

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
        <div style={{ ...mono, color: muted, fontSize: Math.round(sz.small * 0.85) }}>
          TRAVELLER SCORE
        </div>
        <div
          style={{
            display: "flex",
            fontFamily: "Manrope",
            fontWeight: 400,
            fontSize: sz.tier,
            color: ink,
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
      {`@${card.username}`}
    </div>
  );
  const footerTag = (
    <div style={{ ...mono, color: muted, fontSize: Math.round(sz.small * 0.85) }}>
      {!card.storageOwner ? "DEMO RESULT" : "TRAVEL PASSPORT"}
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
        <div style={{ ...mono, color: muted }}>{serialBadge}</div>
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


  return (      <div
        style={{
          width: width / renderScale,
          height: height / renderScale,
          transform: `scale(${renderScale})`,
          transformOrigin: "top left",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: night ? "#203349" : "#FCF5E8",
          backgroundImage: night ? "linear-gradient(145deg,#17263e,#34495c,#63515c)" : "linear-gradient(145deg,#d4e2df,#ead6cf,#f5d7b9)",
          color: ink,
          padding: `${sz.padY}px ${sz.padX}px`,
          position: "relative",
          overflow: "hidden",
          fontFamily: "Manrope",
        }}
      >
        <div style={{ display:"flex", position:"absolute", inset:0, backgroundImage:`url(${assets.paperGrain})`, backgroundRepeat:"repeat", backgroundSize:"512px 512px", opacity:night ? .12 : .1 }} />
        {watermarks}
        {body}
      </div>
);
}
