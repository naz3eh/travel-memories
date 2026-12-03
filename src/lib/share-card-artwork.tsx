import React from "react";
import { getCabinTier } from "@/lib/scoring";
import { getPalette, type PaletteTokens } from "@/lib/palettes";
import { CARD_DIMENSIONS, getCardClass, type CardFormat, type CardSnapshot, type ShareCardPercentiles } from "@/lib/share-card";
import { isPositiveShareCardStat, shareCardHighlights, shareCardStats } from "@/lib/share-card-highlights";
import { SITE_HOST } from "@/lib/site";

export type CardArtworkAssets = {
  stampWatermarks: string[];
  realStamps: string[];
  paperGrain: string;
  homeFlag?: string;
  mascots: Record<string, string>;
};

function sourceSvgColor(red: string, green: string, blue: string): string {
  return `#${red}${green}${blue}`;
}

function paletteMascot(source: string, palette: PaletteTokens): string {
  const prefix = "data:image/svg+xml;base64,";
  if (!source.startsWith(prefix)) return source;
  const bytes = Uint8Array.from(atob(source.slice(prefix.length)), character => character.charCodeAt(0));
  const replacements: Array<[string, string]> = [
    [sourceSvgColor("20", "2D", "48"), palette.ink],
    [sourceSvgColor("CD", "62", "4D"), palette.accent],
    [sourceSvgColor("DC", "EA", "F2"), palette.paperWarm],
    [sourceSvgColor("FC", "F8", "F2"), palette.paperElevated],
    [sourceSvgColor("E3", "A9", "9B"), palette.coverFoil],
  ];
  const svg = replacements.reduce((current, [from, to]) =>
    current.replace(new RegExp(from, "gi"), to), new TextDecoder().decode(bytes));
  const encoded = new TextEncoder().encode(svg);
  let binary = "";
  for (const byte of encoded) binary += String.fromCharCode(byte);
  return `${prefix}${btoa(binary)}`;
}

export function shareCardArtwork(
  card: CardSnapshot,
  format: CardFormat,
  assets: CardArtworkAssets,
  percentiles?: ShareCardPercentiles | null,
) {
  const displayName = card.name;
  const firstName = displayName.split(/\s+/)[0] || card.username;
  const tier = getCabinTier(card.points, card.continents).tier;
  const travellerClass = getCardClass(card);
  const className = travellerClass.name;
  const classId = travellerClass.id;
  const tagline = travellerClass.oneLiner;
  const totalPoints = card.points;
  const highlights = shareCardHighlights(card, percentiles);
  const statItems = shareCardStats(card);
  const hasPercentileHighlight = highlights.includesHomePercentile || highlights.includesWorldPercentile;
  const { width, height } = CARD_DIMENSIONS[format];
  const palette = getPalette(card.paletteId, card.theme ?? "day");
  const mascotSrc = paletteMascot(assets.mascots[classId] || assets.mascots["ink-collector"], palette);
  // Scale the vector layout, not a raster, so higher-resolution exports keep
  // the approved type/mascot proportions rather than shrinking their content.
  const renderScale = width / (format === "og" ? 1200 : 1080);
  const isWide = format === "og";
  const isStory = format === "story";
  const sz = {
    og: {
      padX: 56, padY: 44, wordmark: 28, small: 28, className: 72, classWidth: 520,
      tagline: 28, percentile: 34, score: 112, statNum: 40, statLabel: 28, url: 28, mascot: 222,
    },
    square: {
      padX: 64, padY: 60, wordmark: 32, small: 28, className: 82, classWidth: 520,
      tagline: 30, percentile: 44, score: 116, statNum: 44, statLabel: 28, url: 28, mascot: 262,
    },
    story: {
      padX: 80, padY: 84, wordmark: 42, small: 30, className: 110, classWidth: 760,
      tagline: 32, percentile: 62, score: 150, statNum: 52, statLabel: 30, url: 30, mascot: 400,
    },
  }[format];
  const night = card.theme === "night";
  const ink = palette.ink;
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
      <div style={{ ...mono, color: ink }}>{`${firstName.toUpperCase()}’S TRAVELLER CLASS`}</div>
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
          color: ink,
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

  const stats = statItems.length ? (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        justifyContent: isWide ? "flex-start" : "center",
        alignItems: "baseline",
        width: "100%",
        gap: isWide ? 32 : 24,
      }}
    >
      {statItems.map(({ value, label }) => (
        <div key={label} style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
          <div style={{ display: "flex", fontFamily: "Manrope", fontWeight: 700, fontSize: sz.statNum, lineHeight: 1, color: ink }}>
            {value}
          </div>
          <div style={{ display: "flex", fontFamily: "Manrope", fontWeight: 500, fontSize: sz.statLabel, lineHeight: 1.2, color: ink }}>
            {label}
          </div>
        </div>
      ))}
    </div>
  ) : null;

  const highlight = hasPercentileHighlight && highlights.lines.length ? (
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
      {highlights.includesHomePercentile && assets.homeFlag ? <img src={assets.homeFlag} alt="" width={isStory ? 46 : 34} height={isStory ? 34 : 26}
        style={{ marginRight: 8, borderRadius: 2 }} /> : null}
      {isStory ? (
        highlights.lines.map((line) => (
          <div key={line} style={{ display: "flex" }}>
            {line}
          </div>
        ))
      ) : (
        highlights.lines.join(" · ")
      )}
    </div>
  ) : null;

  const score = isPositiveShareCardStat(totalPoints) ? (
    <div style={{ display: "flex", alignItems: "center", gap: isWide ? 16 : 24,
      padding: isWide ? "14px 20px" : "18px 24px", backgroundColor: palette.paperWarm,
      border: `1.5px solid ${palette.rule}`, borderRadius: 24 }}>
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
      <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: isStory ? 14 : 8 }}>
        <div style={{ ...mono, color: ink, fontSize: sz.small, fontWeight: 700 }}>
          TRAVELLER SCORE
        </div>
        <div
          style={{
            display: "flex",
            fontFamily: "Manrope",
            fontSize: Math.round(sz.score * 0.42),
            lineHeight: 1.1,
            fontWeight: 600,
            color: ink,
          }}
        >
          {`${tier} class`}
        </div>
      </div>
    </div>
  ) : null;

  const url = (
    <div style={{ display: "flex", fontFamily: "Manrope", fontWeight: 600, fontSize: sz.url, color: ink }}>
      {`${SITE_HOST}/@${card.username}`}
    </div>
  );
  const footerTag = (
    <div style={{ ...mono, color: ink, fontSize: sz.small, fontWeight: 700, flexShrink: 0 }}>
      {!card.storageOwner ? "DEMO RESULT" : "TRAVEL PASSPORT"}
    </div>
  );
  const divider = <div style={{ display: "flex", width: "100%", height: 1.5, backgroundColor: palette.rule }} />;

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
      {stats}
      {highlight}
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: "100%", gap: 56 }}>
        {divider}
        {score}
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
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%" }}>
        {identity}
        {mascot}
      </div>
      {stats}
      {highlight}
      <div
        style={{
          display: "flex",
          flexDirection: isWide ? "row" : "column",
          justifyContent: "space-between",
          alignItems: "center",
          width: "100%",
          gap: isWide ? 32 : 44,
          borderTop: `1.5px solid ${palette.rule}`,
          paddingTop: isWide ? 18 : 40,
        }}
      >
        {score}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%" }}>
        {url}
        {footerTag}
      </div>
    </div>
  );

  return (
    <div
      style={{
        width: width / renderScale,
        height: height / renderScale,
        transform: `scale(${renderScale})`,
        transformOrigin: "top left",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        backgroundColor: palette.paperStage,
        backgroundImage: `linear-gradient(145deg,${palette.paperStage},${palette.paper},${palette.paperElevated})`,
        color: ink,
        padding: `${sz.padY}px ${sz.padX}px`,
        position: "relative",
        overflow: "hidden",
        fontFamily: "Manrope",
      }}
    >
      <div
        style={{
          display: "flex",
          position: "absolute",
          inset: 0,
          backgroundImage: `url(${assets.paperGrain})`,
          backgroundRepeat: "repeat",
          backgroundSize: "512px 512px",
          opacity: night ? 0.12 : 0.1,
        }}
      />
      {watermarks}
      {body}
    </div>
  );
}
