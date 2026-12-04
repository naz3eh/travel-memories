import { getMissingFlightCountries } from "./flight-countries";
import { databaseGeneratedStampId } from "./flight-leg-id";
import type { JourneyLeg, VisitedCountry } from "./types";

export type BackfillPassport = {
  profileId: string;
  username: string;
  homeCountryCode: string;
  legs: JourneyLeg[];
  visitedCountries: VisitedCountry[];
  stampCountries: string[];
};

export type BackfillPlan = {
  profileId: string;
  username: string;
  countries: { code: string; year: number; addStamp: boolean }[];
}[];

/** One-time: the non-layover flight countries each passport is missing, home excluded (e.g. skipped as a wrongly guessed home). */
export function planFlightCountryBackfill(passports: readonly BackfillPassport[], now = new Date()): BackfillPlan {
  return passports.flatMap(({ profileId, username, homeCountryCode, legs, visitedCountries, stampCountries }) => {
    const stamped = new Set(stampCountries.map(code => code.toUpperCase()));
    const countries = getMissingFlightCountries(legs, homeCountryCode, visitedCountries, now)
      .map(country => ({ ...country, addStamp: !stamped.has(country.code) }));
    return countries.length ? [{ profileId, username, countries }] : [];
  });
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * One transaction, so it applies completely or not at all. Plain inserts (no
 * "on conflict do nothing"): if a passport changed since the plan, the whole
 * backfill fails instead of applying something other than what was reviewed.
 * Rows match what the app writes when a flight import adds a country.
 */
export function flightCountryBackfillSql(plan: BackfillPlan): string {
  const countries: string[] = [];
  const stamps: string[] = [];
  for (const { profileId, countries: missing } of plan) {
    if (!UUID.test(profileId)) throw new Error(`Invalid profile id: ${profileId}`);
    for (const { code, year, addStamp } of missing) {
      if (!/^[A-Z]{2}$/.test(code) || !Number.isInteger(year)) throw new Error(`Invalid country ${code} ${year}`);
      countries.push(`  ('${profileId}', '${code}', ${year}, 'visited')`);
      if (addStamp) {
        stamps.push(`  ('${databaseGeneratedStampId(profileId, code)}', '${profileId}', '${code}', 'generated', 'entry', '${code}', ${year})`);
      }
    }
  }
  if (!countries.length) return "-- Nothing to backfill.\n";
  return [
    "begin;",
    "insert into public.visited_countries (profile_id, country_code, visit_year, status) values",
    `${countries.join(",\n")};`,
    ...(stamps.length ? [
      "insert into public.stamps (id, profile_id, country_code, kind, direction, port_of_entry, year_only) values",
      `${stamps.join(",\n")};`,
    ] : []),
    "commit;",
    "",
  ].join("\n");
}
