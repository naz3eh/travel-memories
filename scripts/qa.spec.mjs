import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { PNG } from "pngjs";
import { execFile } from "node:child_process";
import { appendFile, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { account, projectRef, scope } from "./qa-accounts.mjs";
import { countryPercentileMatches } from "./qa-country-percentile.mjs";

const formats = [
  ["Feed", 1600, 900],
  ["Square", 1600, 1600],
  ["Story", 1080, 1920],
];
const themeKey = "tm_theme_mode_v1";
const paths = [
  ["landing", "/"], ["profile", "/@demo"], ["classes", "/classes"],
  ["compare", "/@demo/vs/@maya"], ["how-it-works", "/how-it-works"],
];

test.beforeEach(async ({ page }, info) => {
  await setTheme(page, info.project.metadata.theme);
  await openPreview(page.context());
});

async function openPreview(context) {
  const share = process.env.QA_VERCEL_SHARE_URL;
  if (!share) return;
  expect(new URL(share).origin).toBe(new URL(process.env.BASE_URL).origin);
  const response = await context.request.get(share);
  expect(new URL(response.url()).origin, "Share URL must return to the app").toBe(new URL(share).origin);
  expect(response.status()).toBe(200);
}

async function setTheme(page, theme) {
  await page.addInitScript(({ key, theme }) => localStorage.setItem(key, theme), { key: themeKey, theme });
}

async function visit(page, route, theme) {
  const response = await page.goto(route);
  expect(response?.status(), route).toBe(200);
  expect(new URL(page.url()).origin, "Unexpected redirect (check Vercel protection)").toBe(new URL(process.env.BASE_URL).origin);
  await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
  await expect(page.getByRole("main")).toBeVisible();
}

function trackPage(page) {
  const problems = [];
  page.on("pageerror", (error) => problems.push(`exception: ${error.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error") problems.push(`console: ${msg.text()}`);
  });
  page.on("requestfailed", (request) => problems.push(`failed request: ${request.method()} ${new URL(request.url()).pathname}: ${request.failure()?.errorText}`));
  page.on("response", (response) => {
    if (response.status() >= 400) problems.push(`HTTP ${response.status()}: ${new URL(response.url()).pathname}`);
  });
  return () => expect.soft([...new Set(problems)], "console/network errors").toEqual([]);
}

async function buttonContrast(button) {
  return button.evaluate((element) => {
    function rgb(color) {
      return color.match(/[\d.]+/g).map(Number).slice(0, 3);
    }
    function blend(foreground, background, alpha) {
      return foreground.map((value, i) => alpha * value + (1 - alpha) * background[i]);
    }
    function luminance(color) {
      return color.reduce((sum, channel, i) => {
        const value = channel / 255;
        return sum + [0.2126, 0.7152, 0.0722][i] *
          (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
      }, 0);
    }
    const style = getComputedStyle(element);
    const backdrop = rgb(getComputedStyle(element.closest("dialog")).backgroundColor);
    const alpha = Number(style.opacity);
    const foreground = luminance(blend(rgb(style.color), backdrop, alpha));
    const background = luminance(blend(rgb(style.backgroundColor), backdrop, alpha));
    return (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05);
  });
}

async function attachJSON(info, name, value) {
  await info.attach(name, { body: JSON.stringify(value, null, 2), contentType: "application/json" });
}

async function evidence(page, info, label) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].filter((img) => img.loading !== "lazy" || img.complete)
      .map((img) => img.decode().catch(() => {})));
  });
  const path = info.outputPath(`${label}.png`);
  await page.screenshot({ path, fullPage: true, animations: "disabled" });
  await info.attach(label, { path, contentType: "image/png" });
  const { violations, incomplete } = await new AxeBuilder({ page }).analyze();
  const serious = violations.filter(({ impact }) => impact === "critical" || impact === "serious");
  const contrast = violations.filter(({ id }) => id === "color-contrast");
  const readings = serious.map(({ id, impact, nodes }) => ({ id, impact, targets: nodes.map(({ target }) => target) }));
  await attachJSON(info, `axe-${label}`, {
    seriousOrCritical: serious.length, violations: readings,
    contrastNeedingManualReview: incomplete.filter(({ id }) => id === "color-contrast").flatMap(({ nodes }) =>
      nodes.map(({ target }) => target)),
  });
  expect.soft(readings, `${label} serious/critical axe rules`).toEqual([]);
  expect.soft(contrast.map(({ nodes }) => nodes.map(({ target }) => target)), `${label} axe contrast`).toEqual([]);
}

async function cardText(path, theme) {
  const image = PNG.sync.read(await readFile(path));
  const night = theme === "night";
  for (let index = 0; index < image.data.length; index += 4) {
    const lightness = (image.data[index] * 0.2126 + image.data[index + 1] * 0.7152 + image.data[index + 2] * 0.0722) / 255;
    const color = (night ? 1 - lightness : lightness) < 0.42 ? 0 : 255;
    image.data.fill(color, index, index + 3);
  }
  const ocrInput = path.replace(/\.png$/, "-ocr.png");
  await writeFile(ocrInput, PNG.sync.write(image));
  const { stdout } = await promisify(execFile)("tesseract", [ocrInput, "stdout", "--psm", "11"], {
    timeout: 15_000,
    env: { ...process.env, OMP_THREAD_LIMIT: "1" },
  });
  return stdout.normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase();
}

for (const [label, route] of paths) {
  test(`${label}: load, axe and visual evidence`, async ({ page }, info) => {
    const check = trackPage(page);
    await visit(page, route, info.project.metadata.theme);
    if (label === "landing") {
      const demo = page.locator(".landing-passport-demo");
      await demo.scrollIntoViewIfNeeded();
      await expect(demo.getByRole("button", { name: "Passport booklet" })).toBeVisible();
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    }
    await evidence(page, info, label);
    check();
  });
}

test("passport: keyboard page turn, axe and visual evidence", async ({ page }, info) => {
  const check = trackPage(page);
  await visit(page, "/@demo", info.project.metadata.theme);
  const book = page.getByRole("group", { name: "Passport pages" });
  await tabTo(page, page.getByRole("button", { name: "Next page" }));
  const status = book.getByRole("status");
  const before = await status.textContent();
  await page.keyboard.press("ArrowRight");
  await expect(status).not.toHaveText(before);
  await evidence(page, info, "passport");
  check();
});

for (const scope of ["Following", /India/, "Global"]) {
  for (const period of ["All time", "This year"]) {
    test(`leaderboard: ${scope} / ${period}`, async ({ page }, info) => {
      const check = trackPage(page);
      await visit(page, "/leaderboards", info.project.metadata.theme);
      const scopeButton = page.getByRole("button", { name: scope, exact: true });
      const periodButton = page.getByRole("button", { name: period, exact: true });
      await scopeButton.click();
      await periodButton.click();
      await expect(scopeButton).toHaveAttribute("aria-pressed", "true");
      await expect(periodButton).toHaveAttribute("aria-pressed", "true");
      await evidence(page, info, `leaderboard-${(scope.source ?? scope).toLowerCase()}-${period.toLowerCase().replaceAll(" ", "-")}`);
      check();
    });
  }
}

async function tabTo(page, locator) {
  await expect(locator).toBeVisible();
  for (let i = 0; i < 60; i++) {
    if (await locator.evaluate((el) => el === document.activeElement)) break;
    await page.keyboard.press("Tab");
  }
  await expect(locator).toBeFocused();
  expect.soft(await locator.evaluate((el) => {
    const visible = getComputedStyle(el);
    const after = getComputedStyle(el, "::after");
    const hasAfterOutline = after.content !== "none" && after.content !== "normal" &&
      after.outlineStyle !== "none" && Number.parseFloat(after.outlineWidth) > 0;
    return el.matches(":focus-visible") &&
      ((visible.outlineStyle !== "none" && Number.parseFloat(visible.outlineWidth) > 0) ||
        (visible.boxShadow !== "none" && visible.boxShadow !== getComputedStyle(el.parentElement).boxShadow) ||
        hasAfterOutline);
  }), "focused control has a visible outline or ring").toBe(true);
}

for (const [format, width, height] of formats) {
  test(`share ${format}: keyboard, export PNG, axe and visual evidence`, async ({ page }, info) => {
    const check = trackPage(page);
    await visit(page, "/@demo", info.project.metadata.theme);
    const displayName = await page.getByRole("heading", { level: 1 }).textContent();
    const opener = page.getByRole("button", { name: "Share", exact: true });
    await tabTo(page, opener);
    await page.keyboard.press("Enter");
    const modal = page.getByRole("dialog");
    await expect(modal.getByRole("img")).toBeVisible();
    await page.keyboard.press("Tab");
    expect.soft(await modal.evaluate((el) => el.contains(document.activeElement)), "keyboard focus stays in the share dialog").toBe(true);
    await page.keyboard.press("Escape");
    await expect(modal).toBeHidden({ timeout: 2500 });
    await page.screenshot({ path: info.outputPath("share-after-escape.png") });
    await expect.soft(opener).toBeFocused({ timeout: 2500 });
    await opener.click();
    await modal.getByRole("button", { name: format, exact: true }).click();
    const image = modal.getByRole("img");
    await expect(image).toBeVisible();
    await expect(image).toHaveAttribute("alt", new RegExp(displayName.split(" ")[0]));
    const link = modal.getByRole("link", { name: "Download PNG" });
    const query = new URL(await link.getAttribute("href"), page.url()).searchParams;
    expect.soft(query.get("name")).toBe(displayName);
    expect.soft(query.get("theme")).toBe(info.project.metadata.theme);
    const downloadPromise = page.waitForEvent("download");
    await link.click();
    const download = await downloadPromise;
    const path = info.outputPath(`export-${format.toLowerCase()}.png`);
    await download.saveAs(path);
    const png = PNG.sync.read(await readFile(path));
    expect.soft([png.width, png.height], "decoded export dimensions").toEqual([width, height]);
    await info.attach(`export-${format}`, { path, contentType: "image/png" });
    await evidence(page, info, `share-${format.toLowerCase()}`);
    const text = await cardText(path, info.project.metadata.theme);
    await attachJSON(info, `ocr-${format}`, { text });
    expect.soft(text, "rendered export title").toContain(query.get("class").toLowerCase());
    expect.soft(text, "rendered demo export percentile").toMatch(/top\s+\d+\s*%\s+in\s+india/);
    check();
  });
}

async function noMotion(locator) {
  const animations = await locator.evaluate((el) => el.getAnimations({ subtree: true }).flatMap((animation) => {
    const duration = animation.effect?.getComputedTiming().activeDuration;
    return duration > 50 ? [animation.animationName ?? animation.transitionProperty ?? "script animation"] : [];
  }));
  expect.soft(animations, "motion longer than 50ms under prefers-reduced-motion").toEqual([]);
}

test("reduced motion: no globe drift or passport curl", async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const theme = info.project.metadata.theme;
  await visit(page, "/", theme);
  await expect(page.locator(".journal-globe-poster img:visible")).toBeVisible();
  await expect(page.locator("[data-globe-canvas]")).toHaveCount(0);
  await noMotion(page.locator(".journal-globe"));
  await visit(page, "/@demo", theme);
  const next = page.getByRole("button", { name: "Next page" });
  await next.press("ArrowRight");
  await noMotion(page.getByRole("group", { name: "Passport pages" }));
});

test("interactive globe and reveal respond to the keyboard", async ({ page }, info) => {
  const theme = info.project.metadata.theme;
  await visit(page, "/", theme);
  const explore = page.getByRole("button", { name: /Explore globe/ });
  if (info.project.use.viewport.width < 800) {
    await tabTo(page, explore);
    await page.keyboard.press("Enter");
  }
  const globe = page.getByLabel("Rotate globe");
  await page.getByRole("button", { name: "Pause rotation" }).click();
  await expect(page.getByRole("button", { name: "Resume rotation" })).toBeVisible();
  await tabTo(page, globe);
  const canvas = globe.locator("canvas");
  const before = await canvas.screenshot();
  await page.keyboard.press("ArrowRight");
  await expect.poll(async () => before.equals(await canvas.screenshot())).toBe(false);
  await evidence(page, info, "live-globe");
  await visit(page, "/@demo", theme);
  await page.getByRole("button", { name: "Score & Class" }).click();
  const reveal = page.getByRole("region", { name: "Traveller Class reveal" });
  await tabTo(page, reveal);
  await page.keyboard.press("ArrowRight");
  await expect(reveal.getByText(/SLIDE 2 OF 6/)).toBeVisible();
  await evidence(page, info, "class-reveal");
});

test("sign up and sign in pages: load, axe and visual evidence", async ({ page }, info) => {
  const check = trackPage(page);
  await visit(page, "/onboarding", info.project.metadata.theme);
  await expect(page.getByRole("button", { name: "Create account", exact: true })).toBeVisible();
  await evidence(page, info, "sign-up");
  await page.getByRole("button", { name: "Already have an account? Sign in" }).click();
  await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
  await evidence(page, info, "sign-in");
  check();
});

const stampFixture = fileURLToPath(new URL("../public/assets/samples/brazil-original.png", import.meta.url));

function requireApprovedAuth() {
  test.skip(process.env.QA_LIVE_WRITE_ORIGIN !== new URL(process.env.BASE_URL).origin ||
    process.env.QA_SUPABASE_PROJECT_REF !== projectRef || !process.env.QA_ROUND || !process.env.QA_EMAIL_DOMAIN,
  "Not run: signup writes require the approved live QA preview, project ref, round ID and QA mail domain.");
  scope(process.env);
}

async function authForm(page, user, submit) {
  if (submit === "Create account") {
    await page.route("**/auth/v1/signup**", (route) =>
      new URL(route.request().url()).origin === `https://${projectRef}.supabase.co`
        ? route.continue()
        : route.abort("blockedbyclient"));
  }
  await page.getByLabel("Email", { exact: true }).fill(user.email);
  await page.getByLabel("Password", { exact: true }).fill(user.password);
  await page.getByRole("button", { name: submit, exact: true }).click();
}

async function onboard(page, user, code) {
  await page.getByLabel("Passport handle").fill(user.handle);
  await page.getByLabel("Display name").fill(user.displayName);
  await page.getByLabel("Home country").selectOption(code);
  await page.getByRole("button", { name: "Start picking countries" }).click();
  await expect(page.getByRole("heading", { name: /Where have you been/ })).toBeVisible();
}

async function pickCountries(page, homeCode) {
  for (const [code, name] of [["JP", "Japan"], ["PT", "Portugal"], ["GB", "United Kingdom"]].filter(([code]) => code !== homeCode).slice(0, 2)) {
    await page.getByRole("searchbox").fill(name);
    const country = page.getByRole("button", { name: new RegExp(name + "$") });
    await country.click();
    await expect(country).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("img", { name: "Slammed stamp preview" })).toBeVisible();
  }
}

async function saveProfileSetting(page, patch, change) {
  const [response] = await Promise.all([
    page.waitForResponse((response) => {
      const request = response.request();
      const url = new URL(request.url());
      if (url.origin !== `https://${projectRef}.supabase.co` ||
          url.pathname !== "/rest/v1/profiles" || request.method() !== "PATCH") return false;
      const body = request.postDataJSON();
      return Object.entries(patch).every(([key, value]) => body?.[key] === value);
    }),
    change(),
  ]);
  expect(response.ok(), "save passport settings").toBe(true);
}

const consentControl = (page) => page.getByRole("checkbox", {
  name: "Join public leaderboards (only while public)", exact: true,
});

async function makePublic(page) {
  await page.getByRole("button", { name: "Passport privacy settings", exact: true }).click();
  const visibility = page.getByRole("combobox").filter({ has: page.locator('option[value="public"]') });
  await saveProfileSetting(page, { visibility: "public" }, () => visibility.selectOption("public"));
  await expect(visibility).toHaveValue("public");
  await expect(consentControl(page)).not.toBeChecked();
}

async function joinLeaderboards(page) {
  const consent = consentControl(page);
  await expect(consent).not.toBeChecked();
  await saveProfileSetting(page, { leaderboard_opt_in: true, leaderboard_consent_version: 1 }, () => consent.click());
  await expect(consent).toBeChecked();
}

const rankingsTimeout = 45_000;
const globalRowTimeout = 10_000;
const leaderboardRow = (page, user) =>
  page.getByTestId("leaderboard-list").getByRole("listitem").filter({ hasText: user.displayName });

async function publicLeaderboard(page) {
  const response = await page.request.get("/api/leaderboard");
  expect(response.ok(), "public leaderboard request").toBe(true);
  const entries = await response.json();
  expect(Array.isArray(entries), "public leaderboard data").toBe(true);
  return entries;
}

async function waitForPublicRank(page, user, participates) {
  await expect.poll(async () => {
    const entries = await publicLeaderboard(page);
    return entries.some(({ username }) => username === user.handle);
  }, { timeout: rankingsTimeout, intervals: [1_000, 2_500, 5_000] }).toBe(participates);
}

async function openGlobalLeaderboard(page, theme, owner) {
  const navigationStarted = Date.now();
  const navigationStartedAt = new Date().toISOString();
  const [response] = await Promise.all([
    page.waitForResponse((response) => new URL(response.url()).pathname === "/api/leaderboard")
      .then((response) => ({ response, receivedAt: new Date().toISOString() })),
    visit(page, "/leaderboards", theme),
  ]);
  expect(response.response.ok(), "leaderboard page loaded rankings").toBe(true);
  let hydration;
  if (owner) {
    const header = page.getByRole("banner");
    const ownerLink = header.getByRole("link", { name: `@${owner.handle}`, exact: true });
    const scopes = page.getByLabel("Leaderboard scope");
    const homePill = scopes.getByRole("button", { name: `${owner.flag} ${owner.name}`, exact: true });
    const headerState = async () => ({
      visibleLinks: await header.getByRole("link").filter({ visible: true }).allInnerTexts(),
      scopes: await scopes.getByRole("button").allTextContents(),
    });
    const initial = await headerState();
    const readyAfter = (locator) => locator.waitFor({ state: "visible", timeout: rankingsTimeout })
      .then(() => Date.now() - navigationStarted, () => null);
    const [ownerHeaderAfterMs, ownerHomePillAfterMs] = await Promise.all([readyAfter(ownerLink), readyAfter(homePill)]);
    hydration = {
      initial, final: await headerState(), ownerHeaderAfterMs, ownerHomePillAfterMs,
      globalRowTimeoutMs: globalRowTimeout, hydrationTimeoutMs: rankingsTimeout,
      ready: ownerHeaderAfterMs !== null && ownerHomePillAfterMs !== null,
    };
  }
  const global = page.getByRole("button", { name: "Global", exact: true });
  await global.click();
  await expect(global).toHaveAttribute("aria-pressed", "true");
  return { ...response, navigationStartedAt, globalPressedAt: new Date().toISOString(), hydration };
}

async function globalRowVerdict(page, user, flag, name, theme) {
  let verdict;
  const attempts = [];
  for (let retry = 0; retry < 2; retry++) {
    try {
      const ui = await openGlobalLeaderboard(page, theme, { ...user, flag, name });
      const entries = (await ui.response.json())
        .sort((a, b) => b.scoreAllTime - a.scoreAllTime || a.username.localeCompare(b.username));
      const index = entries.findIndex(({ username }) => username === user.handle);
      const entry = entries[index];
      const cutoffScore = entries[49]?.scoreAllTime;
      const dom = await readGlobalRows(page, user, flag, name, ui.hydration.ready);
      verdict = dom.verdict;
      attempts.push({
        requestStartedAt: new Date(ui.response.request().timing().startTime).toISOString(),
        responseReceivedAt: ui.receivedAt,
        navigationStartedAt: ui.navigationStartedAt,
        globalPressedAt: ui.globalPressedAt,
        hydration: ui.hydration,
        snapshotAt: new Date().toISOString(),
        apiRow: entry ? { username: entry.username, score: entry.scoreAllTime, rank: index + 1 } : null,
        cutoffScore,
        outsideTop50OnTie: index >= 50 && entry?.scoreAllTime === cutoffScore,
        ...dom,
      });
    } catch (error) {
      verdict = `load failed or timed out: ${error.message.split("\n")[0]}`;
      attempts.push({ snapshotAt: new Date().toISOString(), verdict });
    }
    if (!verdict) break;
  }
  if (verdict?.startsWith("absent:")) {
    verdict = attempts.every((attempt) => attempt.hydration?.ready && attempt.verdict?.startsWith("absent:"))
      ? "missing: the loaded Global list omitted the passport after owner hydration and an independent reload"
      : "timed out: could not establish a reproducible absence across two hydrated attempts";
  }
  return { verdict, attempts };
}

async function readGlobalRows(page, user, flag, name, hydrated) {
  const rows = page.getByTestId("leaderboard-list").getByRole("listitem");
  const row = rows.filter({ has: page.locator(`a[href="/@${user.handle}"]`) })
    .or(leaderboardRow(page, user));
  let verdict = hydrated ? null : "timed out: authenticated header or owner home-country pill did not hydrate";
  try {
    if (hydrated) {
      await expect(row.filter({ hasText: user.displayName }).filter({ hasText: `${flag} ${name} ·` }))
        .toBeVisible({ timeout: globalRowTimeout });
    }
  } catch {
    if (await row.count()) {
      verdict = await row.first().isVisible()
        ? `mislabeled: ${(await row.allTextContents()).join(" | ")}`
        : "timed out: matching identity is in the DOM but not visible";
    } else {
      const error = await page.getByRole("status").filter({ hasText: "Public rankings couldn’t be loaded" }).isVisible();
      verdict = !error && await rows.count()
        ? "absent: loaded Global list has no row for this passport"
        : "timed out: Global list did not load successfully";
    }
  }
  const visibleRows = await rows.filter({ visible: true }).allInnerTexts();
  const ownerPinned = await row.filter({ has: page.getByText("you", { exact: true }) }).count() > 0;
  return { verdict, visibleRows, ownerPinned };
}

async function uploadStamp(page, info) {
  const opener = page.getByRole("button", { name: "Upload real stamp", exact: true }).first();
  await tabTo(page, opener);
  await page.keyboard.press("Enter");
  const modal = page.getByRole("dialog", { name: "Upload real immigration stamp" });
  const close = modal.getByRole("button", { name: "Close studio" });
  await expect(modal).toBeVisible();
  await expect.soft(close).toBeFocused();
  await evidence(page, info, "upload");
  await page.keyboard.press("Tab");
  expect.soft(await modal.evaluate((el) => el.contains(document.activeElement)), "keyboard focus enters upload dialog").toBe(true);
  await page.keyboard.press("Escape");
  await expect(modal).toBeHidden();
  await expect.soft(opener).toBeFocused();
  await opener.click();
  await close.click();
  await expect(modal).toBeHidden();
  await expect.soft(opener).toBeFocused();
  await opener.click();
  await modal.locator('input[type="file"]').setInputFiles(stampFixture);
  const editor = modal.getByRole("img", { name: "Stamp editor preview" });
  await expect(editor).toBeVisible();
  await editor.scrollIntoViewIfNeeded();
  const box = await editor.boundingBox();
  const startX = box.x + box.width * 0.2;
  const startY = box.y + box.height * 0.72;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX + box.width * 0.38, startY + box.height * 0.12, { steps: 5 });
  await page.mouse.up();
  await expect(modal.getByRole("button", { name: "Clear (1)" })).toBeEnabled();
  await modal.getByRole("combobox", { name: "Country", exact: true }).selectOption("BR");
  await expect.soft(modal.getByRole("combobox", { name: "Direction", exact: true })).toBeVisible();
  const port = modal.getByRole("textbox", { name: "Port / Airport" });
  const date = modal.getByLabel("Stamp Date (required)");
  const review = modal.getByRole("button", { name: "Review safe copy" });
  await date.fill("2012-07-24");
  await port.focus();
  await page.keyboard.press("Tab");
  await expect.soft(date).toBeFocused();
  for (let i = 0; i < 6 && !(await review.evaluate((el) => el === document.activeElement)); i++) {
    await page.keyboard.press("Tab");
    expect.soft(await modal.evaluate((el) => el.contains(document.activeElement)), "date Tab order stays in dialog").toBe(true);
  }
  await expect.soft(review).toBeFocused();
  await review.click();
  const confirm = modal.getByRole("checkbox", { name: /I confirmed no passport number/ });
  const slam = modal.getByRole("button", { name: "Slam real stamp into passport" });
  await expect(slam).toBeDisabled();
  await evidence(page, info, "upload-review-disabled");
  const disabledContrast = await buttonContrast(slam);
  await confirm.check();
  await evidence(page, info, "upload-review");
  const enabledContrast = await buttonContrast(slam);
  await attachJSON(info, "upload-save-contrast", { disabledContrast, enabledContrast });
  expect.soft(enabledContrast, "enabled Save button text contrast").toBeGreaterThanOrEqual(4.5);
  await slam.click();
  await expect(modal).toBeHidden();
  await expect.soft(opener).toBeFocused();
}

async function assertStamp(page) {
  await page.getByRole("button", { name: /^Grid/ }).click();
  await expect(page.getByRole("img", { name: /Brazil real immigration .* stamp/ })).toBeVisible();
}

async function openPassportFromOnboarding(page, user, theme) {
  await page.getByRole("button", { name: "Reveal my Traveller Class" }).click();
  await expect(page).toHaveURL(new URL(`/@${user.handle}?reveal=1`, process.env.BASE_URL).href);
  await expect(page.getByRole("region", { name: "Traveller Class reveal" })).toBeVisible();
  await page.getByRole("link", { name: "View my passport", exact: true }).click();
  await expect(page).toHaveURL(new URL(`/@${user.handle}`, process.env.BASE_URL).href);
  await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
  await expect(page.getByRole("main")).toBeVisible();
}

test("core: sign up, onboarding, stamp, sign out and sign in on a fresh browser", async ({ page, browser }, info) => {
  requireApprovedAuth();
  const networkOnly = process.env.QA_CORE_NETWORK_ONLY === "1";
  const user = account();
  const theme = info.project.metadata.theme;
  const check = trackPage(page);
  await visit(page, "/onboarding", theme);
  await authForm(page, user, "Create account");
  await expect(page.getByLabel("Passport handle"), "Signup must yield a session for the QA account").toBeVisible();
  await evidence(page, info, "onboarding");
  await onboard(page, user, "GB");
  await pickCountries(page, "GB");
  await evidence(page, info, "onboarding-countries");
  await openPassportFromOnboarding(page, user, theme);
  await expect(page.getByRole("heading", { name: user.displayName, exact: true })).toBeVisible();
  if (!networkOnly) {
    await uploadStamp(page, info);
    await assertStamp(page);
  }
  const menu = page.getByRole("button", { name: "Open menu" });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole("button", { name: "Sign out", exact: true }).filter({ visible: true }).click();
  await expect(page.getByRole("button", { name: "Create account", exact: true })).toBeVisible();
  check();

  const context = await browser.newContext({ baseURL: process.env.BASE_URL, viewport: info.project.use.viewport });
  try {
    await openPreview(context);
    const fresh = await context.newPage();
    const checkFresh = trackPage(fresh);
    await setTheme(fresh, theme);
    await visit(fresh, "/onboarding", theme);
    await fresh.getByRole("button", { name: "Already have an account? Sign in" }).click();
    await authForm(fresh, user, "Sign in");
    await expect(fresh).toHaveURL(new RegExp(`/@${user.handle}$`));
    await expect(fresh.getByText("🇬🇧 Based in United Kingdom", { exact: false })).toBeVisible();
    if (!networkOnly) await assertStamp(fresh);
    checkFresh();
  } finally {
    await context.close();
  }
});

test("reduced motion: no first stamp slam", async ({ page }, info) => {
  requireApprovedAuth();
  await page.emulateMedia({ reducedMotion: "reduce" });
  const user = account();
  await visit(page, "/onboarding", info.project.metadata.theme);
  await authForm(page, user, "Create account");
  await onboard(page, user, "GB");
  await pickCountries(page, "GB");
  await noMotion(page.getByRole("img", { name: "Slammed stamp preview" }));
});

test("a public passport stays off leaderboards without explicit consent", async ({ page }, info) => {
  requireApprovedAuth();
  test.setTimeout(2 * rankingsTimeout + 90_000);
  const theme = info.project.metadata.theme;
  const user = account();
  const passport = `/@${user.handle}`;
  await visit(page, "/onboarding", theme);
  await authForm(page, user, "Create account");
  await onboard(page, user, "GB");
  await pickCountries(page, "GB");
  await visit(page, passport, theme);
  await makePublic(page);
  await openGlobalLeaderboard(page, theme);
  await expect(leaderboardRow(page, user)).toHaveCount(0);
  expect((await publicLeaderboard(page)).some(({ username }) => username === user.handle)).toBe(false);

  await visit(page, passport, theme);
  await page.getByRole("button", { name: "Passport privacy settings", exact: true }).click();
  await joinLeaderboards(page);
  await waitForPublicRank(page, user, true);
  await openGlobalLeaderboard(page, theme);
  await expect(leaderboardRow(page, user)).toBeVisible();

  await visit(page, passport, theme);
  await page.getByRole("button", { name: "Passport privacy settings", exact: true }).click();
  await expect(consentControl(page)).toBeChecked();
  await saveProfileSetting(page, { leaderboard_opt_in: false }, () => consentControl(page).click());
  await expect(consentControl(page)).not.toBeChecked();
  await waitForPublicRank(page, user, false);
  await openGlobalLeaderboard(page, theme);
  await expect(leaderboardRow(page, user)).toHaveCount(0);
});

test("home-country round-trip: every onboarding option", async ({ page, browser }, info) => {
  requireApprovedAuth();
  test.setTimeout(90 * 60 * 1000);
  const theme = info.project.metadata.theme;
  const prepare = async (tab, user) => {
    await visit(tab, "/onboarding", theme);
    await authForm(tab, user, "Create account");
    await expect(tab.getByLabel("Home country")).toBeVisible();
  };
  const first = account();
  await prepare(page, first);
  const options = await page.getByLabel("Home country").locator("option").evaluateAll((items) =>
    items.filter((item) => item.value && !item.disabled).map(({ value, text }) => {
      const [flag, ...name] = text.trim().split(/\s+/);
      return { value, flag, name: name.join(" ") };
    }));
  expect(options.length).toBeGreaterThan(0);
  test.setTimeout(info.timeout + options.length * 2 * rankingsTimeout);
  const results = [];
  for (const [index, { value, flag, name }] of options.entries()) {
    const user = index === 0 ? first : account();
    const context = index === 0 ? null : await browser.newContext({ baseURL: process.env.BASE_URL, viewport: info.project.use.viewport });
    const tab = context ? await context.newPage() : page;
    const failures = [];
    let global;
    async function assertVisible(label, locator) {
      try {
        await expect(locator).toBeVisible({ timeout: 1500 });
      } catch {
        failures.push(label);
        const path = info.outputPath(`country-${value}-${label}.png`);
        await tab.screenshot({ path, fullPage: true });
        await info.attach(`country-${value}-${label}`, { path, contentType: "image/png" });
      }
    }
    try {
      if (context) {
        await openPreview(context);
        await setTheme(tab, theme);
        await prepare(tab, user);
      }
      await onboard(tab, user, value);
      await pickCountries(tab, value);
      await openPassportFromOnboarding(tab, user, theme);
      await assertVisible("profile", tab.getByText(`${flag} Based in ${name}`, { exact: false }));
      await makePublic(tab);
      await joinLeaderboards(tab);
      await waitForPublicRank(tab, user, true);
      await tab.getByRole("button", { name: "Share", exact: true }).click();
      const imagePath = await tab.getByRole("link", { name: "Download PNG" }).getAttribute("href");
      const card = info.outputPath(`country-${value}-share.png`);
      let rendered = false;
      let ocrText = "";
      try {
        const dialog = tab.getByRole("dialog", { name: /share/i });
        const source = (await dialog.innerText()).split("\n").find((line) => /top\s+\d+\s*%\s+in\s+/i.test(line));
        if (source) {
          expect(countryPercentileMatches(source, name), `share text: ${source}`).toBe(true);
        } else {
          const image = await tab.request.get(imagePath);
          expect(image.ok(), "country share PNG").toBe(true);
          await writeFile(card, await image.body());
          rendered = true;
          ocrText = await cardText(card, theme);
          expect(countryPercentileMatches(ocrText, name, true), `share OCR: ${ocrText}`).toBe(true);
        }
      } catch (error) {
        failures.push(`share: ${error.message.split("\n")[0]}${ocrText ? ` — ${ocrText}` : ""}`);
        if (rendered) await info.attach(`country-${value}-share`, { path: card, contentType: "image/png" });
      }
      global = await globalRowVerdict(tab, user, flag, name, theme);
      if (global.verdict) {
        failures.push(`global leaderboard: ${global.verdict}`);
        await evidence(tab, info, `country-${value}-global-leaderboard`);
      }
      const row = leaderboardRow(tab, user);
      const country = tab.getByRole("button", { name: `${flag} ${name}`, exact: true });
      await country.click();
      await expect(country).toHaveAttribute("aria-pressed", "true");
      await assertVisible("country-leaderboard", row.filter({ hasText: flag }).filter({ hasText: name }));
    } catch (error) {
      failures.push(error.message.split("\n")[0]);
    } finally {
      if (global) {
        await appendFile(info.outputPath("global-leaderboard.ndjson"), JSON.stringify({ code: value, ...global }) + "\n");
      }
      results.push({ code: value, failures });
      await writeFile(info.outputPath("country-progress.json"), JSON.stringify({ total: options.length, results }));
      await context?.close();
    }
  }
  const passed = results.filter(({ failures }) => !failures.length).length;
  await attachJSON(info, "country-round-trip", { passed, total: options.length, results });
  expect(passed, `${passed}/${options.length} countries pass fully`).toBe(options.length);
});
