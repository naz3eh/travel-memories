import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { DEMO_SAM_DATA } from "@/lib/demo-data";

const store = vi.hoisted(() => ({ passport: null as any }));

vi.mock("@/lib/passport-store", () => ({
  usePassports: () => ({
    ready: true,
    accountEnabled: false,
    accountLoadFailed: false,
    getPassport: () => store.passport,
    activeUsername: "demo",
    addStamp: vi.fn(),
    addMemory: vi.fn(),
    deleteStamp: vi.fn(),
    deleteMemory: vi.fn(),
    addFlightLegs: vi.fn(),
    addVisitedCountries: vi.fn(),
  }),
}));
vi.mock("next/dynamic", () => ({ default: () => () => null }));
vi.mock("@/components/ProfileGlobe", () => ({ ProfileGlobe: () => null }));

import { PassportProfileClient } from "./PassportProfileClient";

it("hides empty profile stats while retaining the map and owner country action", () => {
  store.passport = {
    ...DEMO_SAM_DATA,
    profile: { ...DEMO_SAM_DATA.profile, bio: "" },
    visitedCountries: [],
    stamps: [],
    memories: [],
    legs: [],
    landBorders: [],
  };
  const markup = renderToStaticMarkup(<PassportProfileClient username="demo" />);

  expect(markup).toContain("A map ready to be filled");
  expect(markup).toContain("Add countries");
  expect(markup).toContain('href="/onboarding?edit=1"');
  expect(markup).not.toContain("Countries</p>");
  expect(markup).not.toContain("Real Stamps");
  expect(markup).not.toContain("Traveller Score");
  expect(markup).not.toContain("Earth laps");
});
