import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

vi.mock("@/lib/passport-store", () => ({
  usePassports: () => ({
    allProfiles: {
      demo: { profile: { username: "demo", displayName: "Demo", homeCountryCode: "IN", visibility: "public" } },
      maya: { profile: { username: "maya", displayName: "Maya", homeCountryCode: "GB", visibility: "public" } },
    },
    activeUsername: "demo",
    accountEnabled: false,
  }),
}));

import ComparePage from "./page";

it("opens a username search instead of a fixed demo comparison", async () => {
  const page = await ComparePage({ searchParams: Promise.resolve({ left: "demo" }) });
  const markup = renderToStaticMarkup(page);

  expect(markup).toContain("Compare with a friend");
  expect(markup).toContain("Search public passports by username");
  expect(markup).toContain("Private and unlisted passports are not shown in search.");
  expect(markup).not.toContain("Maya");
  expect(markup).not.toContain("vs @maya");
});
