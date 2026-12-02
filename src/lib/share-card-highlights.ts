import { getCountryByCode } from "@/lib/countries";
import type { CardSnapshot, ShareCardPercentiles } from "@/lib/share-card";

export type ShareCardStat = { value: number; label: string };

export type ShareCardHighlights = {
  lines: string[];
  includesHomePercentile: boolean;
  includesWorldPercentile: boolean;
};

export function isPositiveShareCardStat(value: number): boolean {
  return Number.isSafeInteger(value) && value > 0;
}

export function shareCardStats(card: CardSnapshot): ShareCardStat[] {
  return [
    { value: card.countries, label: card.countries === 1 ? "country" : "countries" },
    { value: card.continents, label: card.continents === 1 ? "continent" : "continents" },
    { value: card.stamps, label: card.stamps === 1 ? "real stamp" : "real stamps" },
  ].filter(stat => isPositiveShareCardStat(stat.value));
}

export function shareCardHighlights(card: CardSnapshot, percentiles?: ShareCardPercentiles | null): ShareCardHighlights {
  const home = getCountryByCode(card.homeCountryCode ?? "");
  const hasPositivePassportStats = isPositiveShareCardStat(card.countries) && isPositiveShareCardStat(card.points);
  const includesHomePercentile = Boolean(percentiles && home && hasPositivePassportStats &&
    Number.isSafeInteger(percentiles.homeCohortSize) && percentiles.homeCohortSize >= 100 &&
    Number.isSafeInteger(percentiles.homePct) && percentiles.homePct >= 1 && percentiles.homePct <= 50);
  const includesWorldPercentile = Boolean(percentiles && hasPositivePassportStats &&
    Number.isSafeInteger(percentiles.worldCohortSize) && percentiles.worldCohortSize >= 100 &&
    Number.isSafeInteger(percentiles.worldPct) && percentiles.worldPct >= 1 && percentiles.worldPct <= 50);

  if (includesHomePercentile || includesWorldPercentile) {
    const lines = [
      ...(includesHomePercentile && home && percentiles ? [`Top ${percentiles.homePct}% in ${home.name}`] : []),
      ...(includesWorldPercentile && percentiles ? [`Top ${percentiles.worldPct}% worldwide`] : []),
    ];
    return { lines, includesHomePercentile, includesWorldPercentile };
  }

  const positiveStats = shareCardStats(card);
  return {
    lines: positiveStats.length ? [positiveStats.map(({ value, label }) => `${value} ${label}`).join(" · ")] : [],
    includesHomePercentile: false,
    includesWorldPercentile: false,
  };
}
