import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

const store = vi.hoisted(() => ({
  allProfiles: {}, activeUsername: "constructor", accountEnabled: false,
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

it("renders valid prototype-named public travellers absent from the local passport store", () => {
  const markup = renderToStaticMarkup(<LeaderboardsPage />);
  expect(markup).toContain("Traveller constructor");
  expect(markup).toContain("Traveller __proto__");
  expect(store.getPassport).toHaveBeenCalledWith("constructor");
  expect(store.getPassport).toHaveBeenCalledWith("__proto__");
  expect(markup.match(/aria-label="About [^"]+ class"/g) ?? []).toHaveLength(2);
  expect(markup.match(/aria-expanded="false"/g) ?? []).toHaveLength(2);
  expect(markup).not.toContain('role="dialog"');
  expect(markup).not.toContain("See all classes");
  expect(markup).not.toContain('href="/classes"');
});
