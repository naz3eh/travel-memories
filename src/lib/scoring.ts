import {
  ALL_CONTINENTS,
  COUNTRY_MAP,
  SOVEREIGN_COUNT,
  TOTAL_WITH_TERRITORIES,
} from "./countries";
import { flightDistanceKm } from "./flight-stats";
import type {
  CabinTierName,
  Continent,
  CountryInfo,
  ScoreBreakdown,
  TravellerClassMeta,
  TravellerPassportData,
} from "./types";

export const EARTH_CIRCUMFERENCE_KM = 40_075;

export const TRAVELLER_CLASSES: TravellerClassMeta[] = [
  {
    id: "centurion",
    name: "The Centurion",
    oneLiner: "Triple digits. The club notices you.",
    rule: "Visit at least 100 countries.",
    mascotAsset: "/assets/mascots/centurion.svg",
    mascotDescription: "Albatross wearing a tiny laurel wreath",
    demoPercent: 1,
  },
  {
    id: "ink-collector",
    name: "The Ink Collector",
    oneLiner: "Your passport is a gallery.",
    rule: "Have real stamps from at least 10 countries, covering 40% or more of the countries you’ve visited.",
    mascotAsset: "/assets/mascots/ink-collector.svg",
    mascotDescription: "Smiling rubber stamp with ink-pad blush",
    demoPercent: 12,
  },
  {
    id: "off-map-explorer",
    name: "The Off-Map Explorer",
    oneLiner: "You go where the guidebooks run out.",
    rule: "Visit at least 6 countries beyond home, with an average destination rarity score of 0.55 or higher.",
    mascotAsset: "/assets/mascots/off-map-explorer.svg",
    mascotDescription: "Mountain goat with a compass on a string",
    demoPercent: 4,
  },
  {
    id: "full-set",
    name: "The Full Set",
    oneLiner: "Every continent, ticked.",
    rule: "Visit at least 6 continents.",
    mascotAsset: "/assets/mascots/full-set.svg",
    mascotDescription: "Tortoise whose shell is a little globe",
    demoPercent: 2,
  },
  {
    id: "border-hopper",
    name: "The Border Hopper",
    oneLiner: "Who needs airports?",
    rule: "Cross at least 8 different land borders, and at least as many as your flights in the last 3 years.",
    mascotAsset: "/assets/mascots/border-hopper.svg",
    mascotDescription: "Frog with a backpack mid-leap over a dotted line",
    demoPercent: 7,
  },
  {
    id: "long-hauler",
    name: "The Long Hauler",
    oneLiner: "Ten hours? That's a nap.",
    rule: "Take at least 5 flights averaging 5,000 km or more.",
    mascotAsset: "/assets/mascots/long-hauler.svg",
    mascotDescription: "Sleepy owl with neck pillow and eye mask",
    demoPercent: 8,
  },
  {
    id: "window-seat",
    name: "The Window Seat",
    oneLiner: "Your second home is 35,000 ft.",
    rule: "Fly 40 times in the last year, or complete 5 Earth-laps with at least 3 flights per visited country (3 flights minimum).",
    mascotAsset: "/assets/mascots/window-seat.svg",
    mascotDescription: "Paper plane in sunglasses",
    demoPercent: 11,
  },
  {
    id: "weekend-escapist",
    name: "The Weekend Escapist",
    oneLiner: "Friday flight, Monday desk.",
    rule: "Complete 8 short-haul round trips in 12 months; each flight is under 1,500 km and returns within 14 days.",
    mascotAsset: "/assets/mascots/weekend-escapist.svg",
    mascotDescription: "Tote bag with a sun hat and a 48h tag",
    demoPercent: 10,
  },
  {
    id: "memory-keeper",
    name: "The Memory Keeper",
    oneLiner: "You don't just go. You remember.",
    rule: "Save at least 20 memories and at least 3 times as many memories as countries visited.",
    mascotAsset: "/assets/mascots/memory-keeper.svg",
    mascotDescription: "Polaroid camera with big eyes",
    demoPercent: 14,
  },
  {
    id: "globetrotter",
    name: "The Globetrotter",
    oneLiner: "Passport always within reach.",
    rule: "Visit at least 25 countries across 4 or more continents, when no specialist class qualifies.",
    mascotAsset: "/assets/mascots/globetrotter.svg",
    mascotDescription: "Hot-air balloon with a striped envelope",
    demoPercent: 9,
  },
  {
    id: "wanderer",
    name: "The Wanderer",
    oneLiner: "Curious, unhurried, always planning the next one.",
    rule: "Visit at least 3 countries beyond home, when no other class qualifies.",
    mascotAsset: "/assets/mascots/wanderer.svg",
    mascotDescription: "Fox with a rolled map",
    demoPercent: 16,
  },
  {
    id: "fledgling",
    name: "The Fledgling",
    oneLiner: "First stamps. Big plans.",
    rule: "Fewer than 3 countries outside your home country, when no other class qualifies.",
    mascotAsset: "/assets/mascots/fledgling.svg",
    mascotDescription: "Chick peeking out of a half-zipped suitcase",
    demoPercent: 6,
  },
];

const CLASS_BY_ID = Object.fromEntries(
  TRAVELLER_CLASSES.map((c) => [c.id, c]),
);

export function getCabinTier(
  score: number,
  continentsCount: number,
): { tier: CabinTierName; nextTier: CabinTierName | null; pointsToNextTier: number } {
  if (score >= 8000 && continentsCount >= 7) {
    return { tier: "Orbit", nextTier: null, pointsToNextTier: 0 };
  }
  if (score >= 4000) {
    return {
      tier: "Private Jet",
      nextTier: continentsCount >= 7 ? "Orbit" : null,
      pointsToNextTier: continentsCount >= 7 ? Math.max(0, 8000 - score) : 0,
    };
  }
  if (score >= 1500) {
    return { tier: "First", nextTier: "Private Jet", pointsToNextTier: 4000 - score };
  }
  if (score >= 500) {
    return { tier: "Business", nextTier: "First", pointsToNextTier: 1500 - score };
  }
  if (score >= 150) {
    return { tier: "Premium Economy", nextTier: "Business", pointsToNextTier: 500 - score };
  }
  return { tier: "Economy", nextTier: "Premium Economy", pointsToNextTier: 150 - score };
}

export function calculateTravellerScore(
  data: TravellerPassportData,
  now: Date = new Date(),
): ScoreBreakdown {
  const { profile, visitedCountries, stamps, memories, legs, landBorders } = data;
  const homeCode = profile.homeCountryCode.toUpperCase();

  // Filter visited countries (exclude transit per MTP rule; respect territories setting)
  const uniqueVisited = new Map<string, CountryInfo>();
  for (const vc of visitedCountries) {
    if (vc.status !== "visited") continue;
    const info = COUNTRY_MAP[vc.countryCode.toUpperCase()];
    if (!info) continue;
    if (info.isTerritory && !profile.countTerritories) continue;
    uniqueVisited.set(info.code, info);
  }

  const visitedList = [...uniqueVisited.values()];
  const visitedCount = visitedList.length;
  const poolSize = profile.countTerritories ? TOTAL_WITH_TERRITORIES : SOVEREIGN_COUNT;
  const worldPercent = Number(((visitedCount / poolSize) * 100).toFixed(1));

  // 1. Countries points: Home = flat 10; non-home = 10 + 40 * rarity
  const countryPointsByCode = new Map<string, number>();
  let countriesPoints = 0;
  let nonHomeRaritySum = 0;
  let nonHomeCount = 0;
  let rarestCountry: CountryInfo | null = null;

  for (const country of visitedList) {
    if (country.code === homeCode) {
      countryPointsByCode.set(country.code, 10);
      countriesPoints += 10;
    } else {
      const pts = 10 + 40 * country.rarity;
      countryPointsByCode.set(country.code, pts);
      countriesPoints += pts;
      nonHomeRaritySum += country.rarity;
      nonHomeCount += 1;
      if (!rarestCountry || country.rarity > rarestCountry.rarity) {
        rarestCountry = country;
      }
    }
  }
  const averageRarity = nonHomeCount > 0 ? nonHomeRaritySum / nonHomeCount : 0;

  // 2. Continents points: 25 per continent, Antarctica = 50 (max 200)
  const continentBreakdown = Object.fromEntries(
    ALL_CONTINENTS.map((c) => [c, 0]),
  ) as Record<Continent, number>;
  for (const country of visitedList) {
    continentBreakdown[country.continent] += 1;
  }
  const visitedContinents = ALL_CONTINENTS.filter((c) => continentBreakdown[c] > 0);
  const continentsCount = visitedContinents.length;
  const continentsPoints = visitedContinents.reduce(
    (sum, c) => sum + (c === "Antarctica" ? 50 : 25),
    0,
  );

  // 3. Ink points: per country with >=1 real stamp photo: +50% of country pts (+75% if inkVerified)
  const realStampByCountry = new Map<string, { verified: boolean }>();
  for (const stamp of stamps) {
    if (stamp.kind !== "real" || !stamp.redactedImageUrl) continue;
    const code = stamp.countryCode.toUpperCase();
    if (!uniqueVisited.has(code)) continue;
    const prev = realStampByCountry.get(code);
    realStampByCountry.set(code, {
      verified: Boolean(prev?.verified || stamp.inkVerified),
    });
  }
  let inkPoints = 0;
  let verifiedStampedCountriesCount = 0;
  for (const [code, meta] of realStampByCountry.entries()) {
    const basePts = countryPointsByCode.get(code) ?? 10;
    const multiplier = meta.verified ? 0.75 : 0.5;
    inkPoints += basePts * multiplier;
    if (meta.verified) verifiedStampedCountriesCount += 1;
  }
  const stampedCountriesCount = realStampByCountry.size;

  // 4. Flights points: 40 * log2(1 + km / 40,075)
  const flightLegs = legs.filter((l) => l.mode === "flight");
  const totalFlights = flightLegs.length;
  const totalFlightKm = flightLegs.reduce((sum, l) => sum + flightDistanceKm(l), 0);
  const flightsPoints = 40 * Math.log2(1 + totalFlightKm / EARTH_CIRCUMFERENCE_KM);

  // 5. Borders points: 8 per unique land border pair
  const uniqueBorderKeys = new Set<string>();
  for (const border of landBorders) {
    const [a, b] = [border.countryA.toUpperCase(), border.countryB.toUpperCase()].sort();
    if (a && b && a !== b) {
      uniqueBorderKeys.add(`${a}-${b}`);
    }
  }
  const uniqueBordersCount = uniqueBorderKeys.size;
  const bordersPoints = uniqueBordersCount * 8;

  // 6. Memories points: 2 per memory, max 1 per country per day, capped at 100
  const memoryDayKeys = new Set<string>();
  for (const mem of memories) {
    const dayKey = `${mem.countryCode.toUpperCase()}:${mem.visitedDate || mem.id}`;
    memoryDayKeys.add(dayKey);
  }
  const publicMemoryCount = data.scoreContext?.countedMemories;
  const countedMemoriesCount = typeof publicMemoryCount === "number" && Number.isInteger(publicMemoryCount) &&
    publicMemoryCount >= 0 && publicMemoryCount <= memories.length ? publicMemoryCount : memoryDayKeys.size;
  const memoriesPoints = Math.min(100, countedMemoriesCount * 2);

  // Round once at the end per DESIGN.md
  const total = Math.round(
    countriesPoints +
      continentsPoints +
      inkPoints +
      flightsPoints +
      bordersPoints +
      memoriesPoints,
  );

  const { tier, nextTier, pointsToNextTier } = getCabinTier(total, continentsCount);

  // Evaluate Traveller Class (12 classes)
  const oneYearAgo = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
  const threeYearsAgo = new Date(now.getTime() - 3 * 365 * 24 * 60 * 60 * 1000);

  const flightsLast12m = flightLegs.filter((l) => {
    const d = Date.parse(l.departureDate);
    return !Number.isNaN(d) && d >= oneYearAgo.getTime();
  });
  const flightsLast3y = flightLegs.filter((l) => {
    const d = Date.parse(l.departureDate);
    return !Number.isNaN(d) && d >= threeYearsAgo.getTime();
  });
  const shortHaulLast12m = flightsLast12m
    .filter((l) => l.distanceKm > 0 && l.distanceKm < 1500)
    .sort((a, b) => Date.parse(a.departureDate) - Date.parse(b.departureDate));
  // Pair actual outbound (A -> B) and return (B -> A) legs within 14 days
  const usedShortHaul = new Set<number>();
  let shortHaulRoundTrips = 0;
  for (let i = 0; i < shortHaulLast12m.length; i++) {
    if (usedShortHaul.has(i)) continue;
    const out = shortHaulLast12m[i];
    const outTime = Date.parse(out.departureDate);
    for (let j = i + 1; j < shortHaulLast12m.length; j++) {
      if (usedShortHaul.has(j)) continue;
      const ret = shortHaulLast12m[j];
      const retTime = Date.parse(ret.departureDate);
      if (retTime - outTime > 14 * 24 * 60 * 60 * 1000) break;
      if (
        ret.originCode.toUpperCase() === out.destinationCode.toUpperCase() &&
        ret.destinationCode.toUpperCase() === out.originCode.toUpperCase()
      ) {
        usedShortHaul.add(i);
        usedShortHaul.add(j);
        shortHaulRoundTrips += 1;
        break;
      }
    }
  }
  const avgFlightKm = totalFlights > 0 ? totalFlightKm / totalFlights : 0;
  const earthLaps = totalFlightKm / EARTH_CIRCUMFERENCE_KM;
  const stampedRatio = visitedCount > 0 ? stampedCountriesCount / visitedCount : 0;

  interface Candidate {
    id: string;
    strength: number;
    reason: string;
    order: number;
  }

  const candidates: Candidate[] = [];

  // 1. The Centurion
  if (visitedCount >= 100) {
    candidates.push({
      id: "centurion",
      strength: visitedCount / 100,
      reason: `Because you have visited ${visitedCount} countries — triple digits.`,
      order: 1,
    });
  }

  // 2. The Ink Collector
  if (stampedCountriesCount >= 10 && stampedRatio >= 0.4) {
    candidates.push({
      id: "ink-collector",
      strength: Math.max(stampedCountriesCount / 10, stampedRatio / 0.4),
      reason: `Because ${stampedCountriesCount} of your ${visitedCount} countries have real ink.`,
      order: 2,
    });
  }

  // 3. The Off-Map Explorer
  if (nonHomeCount >= 6 && averageRarity >= 0.55) {
    candidates.push({
      id: "off-map-explorer",
      strength: averageRarity / 0.55,
      reason: `Because your average destination rarity is ${averageRarity.toFixed(2)} across ${nonHomeCount} countries.`,
      order: 3,
    });
  }

  // 4. The Full Set
  if (continentsCount >= 6) {
    candidates.push({
      id: "full-set",
      strength: continentsCount / 6,
      reason: `Because your passport spans ${continentsCount} continents.`,
      order: 4,
    });
  }

  // 5. The Border Hopper
  if (uniqueBordersCount >= 8 && uniqueBordersCount >= flightsLast3y.length) {
    candidates.push({
      id: "border-hopper",
      strength: uniqueBordersCount / 8,
      reason: `Because you crossed ${uniqueBordersCount} unique land borders.`,
      order: 5,
    });
  }

  // 6. The Long Hauler
  if (totalFlights >= 5 && avgFlightKm >= 5000) {
    candidates.push({
      id: "long-hauler",
      strength: avgFlightKm / 5000,
      reason: `Because your flights average ${Math.round(avgFlightKm).toLocaleString()} km across ${totalFlights} legs.`,
      order: 6,
    });
  }

  // 7. The Window Seat
  const windowByYear = flightsLast12m.length >= 40;
  const windowByLifetime = earthLaps >= 5 && totalFlights >= 3 * Math.max(1, visitedCount);
  if (windowByYear || windowByLifetime) {
    candidates.push({
      id: "window-seat",
      strength: windowByYear ? flightsLast12m.length / 40 : earthLaps / 5,
      reason: windowByYear
        ? `Because you logged ${flightsLast12m.length} flights in the last 12 months.`
        : `Because you flew ${earthLaps.toFixed(1)} laps of Earth across ${totalFlights} flights.`,
      order: 7,
    });
  }

  // 8. The Weekend Escapist
  if (shortHaulRoundTrips >= 8) {
    candidates.push({
      id: "weekend-escapist",
      strength: shortHaulRoundTrips / 8,
      reason: `Because you took ${shortHaulRoundTrips} short-haul round trips in the last year.`,
      order: 8,
    });
  }

  // 9. The Memory Keeper
  if (memories.length >= 20 && memories.length >= 3 * Math.max(1, visitedCount)) {
    candidates.push({
      id: "memory-keeper",
      strength: memories.length / 20,
      reason: `Because you kept ${memories.length} memories across ${visitedCount} countries.`,
      order: 9,
    });
  }

  // Sort earned specialist classes (1-9) by highest strength, then class order
  candidates.sort((a, b) => {
    if (b.strength !== a.strength) return b.strength - a.strength;
    return a.order - b.order;
  });

  let primary: TravellerClassMeta;
  let runnerUp: TravellerClassMeta | null = null;
  let classReason: string;

  if (candidates.length > 0) {
    primary = CLASS_BY_ID[candidates[0].id];
    classReason = candidates[0].reason;
    if (candidates.length > 1) {
      runnerUp = CLASS_BY_ID[candidates[1].id];
    } else if (visitedCount >= 25 && continentsCount >= 4) {
      runnerUp = CLASS_BY_ID["globetrotter"];
    }
  } else if (visitedCount >= 25 && continentsCount >= 4) {
    primary = CLASS_BY_ID["globetrotter"];
    classReason = `Because you explored ${visitedCount} countries across ${continentsCount} continents.`;
  } else if (nonHomeCount >= 3) {
    primary = CLASS_BY_ID["wanderer"];
    classReason = `Because you have explored ${nonHomeCount} countries beyond home.`;
  } else {
    primary = CLASS_BY_ID["fledgling"];
    classReason = `Because your passport is just getting started with ${visitedCount} ${visitedCount === 1 ? "country" : "countries"}.`;
  }

  return {
    countriesPoints: Math.round(countriesPoints * 10) / 10,
    continentsPoints,
    inkPoints: Math.round(inkPoints * 10) / 10,
    flightsPoints: Math.round(flightsPoints * 10) / 10,
    bordersPoints,
    memoriesPoints,
    total,
    tier,
    nextTier,
    pointsToNextTier,
    visitedCount,
    worldPercent,
    continentsCount,
    continentBreakdown,
    stampedCountriesCount,
    verifiedStampedCountriesCount,
    totalFlightKm: Math.round(totalFlightKm),
    totalFlights,
    uniqueBordersCount,
    countedMemoriesCount,
    averageRarity: Math.round(averageRarity * 100) / 100,
    rarestCountry,
    travellerClass: primary,
    runnerUpClass: runnerUp,
    classReason,
  };
}
