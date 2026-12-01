import { readFile } from "node:fs/promises";

const report = JSON.parse(await readFile("qa-results/results.json", "utf8"));
const browsers = new Set();
let axe = 0;
let axeScans = 0;
let countryScans = 0;
async function output(suite) {
  for (const spec of suite.specs ?? []) {
    for (const test of spec.tests) {
      for (const result of test.results.slice(-1)) {
        if (result.status !== "skipped") browsers.add(test.projectName.split("-")[0]);
        for (const attachment of result.attachments ?? []) {
          if (attachment.name !== "country-round-trip" && !attachment.name.startsWith("axe-")) continue;
          const data = JSON.parse(attachment.path
            ? await readFile(attachment.path, "utf8")
            : Buffer.from(attachment.body, "base64").toString());
          if (attachment.name === "country-round-trip") {
            countryScans++;
            console.log(`${test.projectName}: ${data.passed}/${data.total} countries pass`);
          }
          else {
            axe += data.seriousOrCritical;
            axeScans++;
          }
        }
      }
    }
  }
  for (const child of suite.suites ?? []) await output(child);
}
for (const suite of report.suites) await output(suite);
console.log(`Browsers attempted: ${[...browsers].join(", ") || "none"}`);
console.log(`Serious/critical axe rule violations: ${axe} across ${axeScans} completed scans`);
if (!countryScans) console.log("Country round-trip: not run or no completed cells.");
console.log(`Playwright: ${report.stats.expected} expected, ${report.stats.unexpected} failed, ${report.stats.skipped} skipped`);
const scores = await readFile("qa-results/lighthouse/scores.json", "utf8").catch((error) => {
  if (error.code === "ENOENT") return null;
  throw error;
});
if (scores) for (const score of JSON.parse(scores)) console.log(score);
else console.log("No Lighthouse results.");
