// Run with node_modules/.bin/vite-node after editing demo-data.ts.
// The global provider needs the seed, not the airport lookup catalog.
import { writeFileSync } from "node:fs";
import { DEMO_PROFILES } from "../src/lib/demo-data";
writeFileSync(new URL("../src/lib/demo-passports.json", import.meta.url), JSON.stringify(DEMO_PROFILES));
