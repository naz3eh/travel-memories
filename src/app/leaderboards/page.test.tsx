import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";

const store = vi.hoisted(() => ({
  allProfiles: {}, activeUsername: "constructor" as string | null, accountEnabled: false,
  getPassport: vi.fn(() => null),
}));
vi.mock("@/lib/passport-store", () => ({ usePassports: () => store }));
vi.mock("@/lib/demo-data", async importOriginal => {
  const actual = await importOriginal<typeof import("@/lib/demo-data")>();
  const sample = Object.values(actual.DEMO_LEADERBOARD).flat()[0];
  const rows = ["constructor", "__proto__"].map(username => ({ ...sample, username, displayName: `Traveller ${username}` }));
  return { ...actual, DEMO_LEADERBOARD: { Following: rows, Global: rows } };
});
import LeaderboardsPage from "./page";

beforeEach(() => {
  store.accountEnabled = false;
  store.activeUsername = "constructor";
  store.getPassport.mockClear();
});

it("renders valid prototype-named public travellers absent from the local passport store", () => {
  const markup = renderToStaticMarkup(<LeaderboardsPage />);
  expect(markup).toContain("Traveller constructor");
  expect(markup).toContain("Traveller __proto__");
  expect(store.getPassport).toHaveBeenCalledWith("constructor");
  expect(store.getPassport).toHaveBeenCalledWith("__proto__");
  expect(markup).toMatch(/aria-pressed="true" aria-label="Global"/);
  expect(markup).toMatch(/aria-pressed="false" aria-label="Following"/);
  expect(markup).toContain("publicly shared journeys");
  expect(markup).not.toContain("opted-in");
  expect(markup).not.toContain("opt-in");
  expect(markup).not.toContain("here by choice");
  expect(markup.match(/aria-label="About [^"]+ class"/g) ?? []).toHaveLength(2);
  expect(markup.match(/aria-expanded="false"/g) ?? []).toHaveLength(2);
  expect(markup).not.toContain('role="dialog"');
  expect(markup).not.toContain("See all classes");
  expect(markup).not.toContain('href="/classes"');
});

it("describes the public leaderboard without implying every public profile is listed", () => {
  store.accountEnabled = true;
  store.activeUsername = null;
  const markup = renderToStaticMarkup(<LeaderboardsPage />);
  expect(markup).toMatch(/aria-pressed="true" aria-label="Global"/);
  expect(markup).toContain("Top 50 eligible public entries.");
  expect(markup).toContain("Country rankings group travellers by home country.");
  expect(markup).not.toContain("opted-in");
  expect(markup).not.toContain("opt-in");
});
