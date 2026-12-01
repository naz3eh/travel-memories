import { defineConfig } from "@playwright/test";
import { fileURLToPath } from "node:url";

export const widths = [320, 390, 768, 1440];
export const themes = ["day", "night"];
const baseURL = process.env.BASE_URL;
if (!baseURL) throw new Error("Set BASE_URL to the isolated V4 preview (or localhost for diagnostics).");

export default defineConfig({
  testDir: ".",
  testMatch: "qa.spec.mjs",
  timeout: 90_000,
  expect: { timeout: 8_000 },
  workers: 2,
  outputDir: "../qa-results/tests",
  reporter: [["list"], ["json", { outputFile: fileURLToPath(new URL("../qa-results/results.json", import.meta.url)) }]],
  use: { baseURL, acceptDownloads: true, screenshot: "only-on-failure" },
  projects: ["chromium", "webkit"].flatMap((browserName) => widths.flatMap((width) =>
    themes.map((theme) => ({
      name: `${browserName}-${width}-${theme}`,
      metadata: { theme },
      use: { browserName, viewport: { width, height: width < 768 ? 844 : 900 } },
    })),
  )),
});
