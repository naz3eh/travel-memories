// One-time backfill: add the non-layover flight countries (never the home country)
// a passport is missing, e.g. skipped because home was guessed wrong at import.
// Read-only until you run the SQL it writes.
//
//   1. supabase db query --remote --read-only -f scripts/backfill-flight-countries.sql > dump.json
//   2. npx tsx scripts/backfill-flight-countries.ts dump.json backfill.sql   (prints the report)
//   3. Review, then: supabase db query --remote -f backfill.sql (one transaction).
import { readFileSync, writeFileSync } from "node:fs";
import { flightCountryBackfillSql, planFlightCountryBackfill, type BackfillPassport } from "../src/lib/flight-country-backfill";
import type { JourneyLeg, VisitedCountry } from "../src/lib/types";

const camel = (row: Record<string, unknown>) => Object.fromEntries(Object.entries(row)
  .filter(([, value]) => value != null)
  .map(([key, value]) => [key.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase()), value]));

type DumpRow = { id: string; username: string; home_country_code: string; legs: Record<string, unknown>[]; visited: Record<string, unknown>[]; stamp_countries: string[] };

const [input, output] = process.argv.slice(2);
if (!input || !output) throw new Error("Usage: tsx scripts/backfill-flight-countries.ts <dump.json> <out.sql>");
const text = readFileSync(input, "utf8");
const dump = JSON.parse(text.slice(text.indexOf("{"))) as { rows?: DumpRow[]; data?: DumpRow[] };
const passports: BackfillPassport[] = (dump.rows ?? dump.data ?? []).map(row => ({
  profileId: row.id,
  username: row.username,
  homeCountryCode: row.home_country_code,
  legs: row.legs.map(leg => camel(leg) as unknown as JourneyLeg),
  visitedCountries: row.visited.map(country => camel(country) as unknown as VisitedCountry),
  stampCountries: row.stamp_countries,
}));

const plan = planFlightCountryBackfill(passports);
console.log(`${passports.length} profiles with flights; ${plan.length} missing countries.`);
for (const { username, countries } of plan) {
  console.log(`@${username}: ${countries.map(({ code, year, addStamp }) => `${code} ${year}${addStamp ? "" : " (stamp exists)"}`).join(", ")}`);
}
writeFileSync(output, flightCountryBackfillSql(plan));
console.log(`Wrote ${output}`);
