import lighthouse from "lighthouse";
import { createRequire } from "node:module";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";
import { themes, widths } from "./qa.config.mjs";

const { default: puppeteer } = await import(createRequire(import.meta.resolve("lighthouse")).resolve("puppeteer-core"));
const base = new URL(process.env.BASE_URL);
const share = process.env.QA_VERCEL_SHARE_URL;
if (share && new URL(share).origin !== base.origin) throw new Error("Share URL and BASE_URL must have the same origin.");
const audits = [
  ["landing", "/"],
  ["demo-and-passport", "/@demo"],
];
const outputs = "qa-results/lighthouse";
await mkdir(outputs, { recursive: true });
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || chromium.executablePath(),
  args: ["--no-sandbox"] });
const results = [];
const auditWidths = process.env.QA_LIGHTHOUSE_WIDTH ? [Number(process.env.QA_LIGHTHOUSE_WIDTH)] : widths;
try {
  for (const width of auditWidths) {
    for (const theme of themes) {
      for (const [surface, path] of audits) {
        const context = await browser.createBrowserContext();
        const label = `${surface}-${width}-${theme}`;
        const page = await context.newPage();
        try {
          const url = new URL(path, base);
          if (share) {
            const response = await page.goto(share);
            if (!response?.ok() || new URL(page.url()).origin !== base.origin) throw new Error("Share URL did not unlock the preview");
            const cdp = await page.createCDPSession();
            await cdp.send("Network.clearBrowserCache");
            await cdp.detach();
          }
          await page.evaluateOnNewDocument((mode) => localStorage.setItem("tm_theme_mode_v1", mode), theme);
          const result = await lighthouse(url.href, {
            onlyCategories: ["performance", "accessibility"], logLevel: "error", disableStorageReset: Boolean(share),
            formFactor: "mobile", screenEmulation: { mobile: true, width, height: width < 768 ? 844 : 900, deviceScaleFactor: 2, disabled: false },
          }, undefined, page);
          const { categories, runtimeError, finalDisplayedUrl } = result.lhr;
          if (runtimeError || new URL(finalDisplayedUrl).origin !== base.origin) throw new Error(runtimeError?.message ?? "Unexpected redirect from preview");
          const actualTheme = await page.evaluate(() => document.documentElement.dataset.theme);
          if (actualTheme !== theme) throw new Error(`Expected ${theme}, got ${actualTheme}`);
          const performance = Math.round(categories.performance.score * 100);
          const accessibility = Math.round(categories.accessibility.score * 100);
          const pass = performance >= 90 && accessibility >= 90;
          const screenshot = `${outputs}/${label}.png`;
          await page.screenshot({ path: screenshot, fullPage: true });
          await writeFile(`${outputs}/${label}.json`, JSON.stringify(result.lhr, null, 2));
          results.push({ surface, width, theme, performance, accessibility, pass, screenshot });
          console.log(`${label}: Performance ${performance}, Accessibility ${accessibility}${pass ? "" : " FAIL"}`);
        } catch (error) {
          results.push({ surface, width, theme, pass: false, error: error.message });
          console.error(`${label}: ${error.message}`);
        } finally {
          await context.close();
        }
      }
    }
  }
} finally {
  await writeFile(`${outputs}/scores.json`, JSON.stringify(results, null, 2));
  await browser.close();
}
if (results.some(({ pass }) => !pass)) process.exitCode = 1;
