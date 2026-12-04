import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { MemoriesTab } from "./MemoriesTab";
import { DEMO_SAM_DATA } from "@/lib/demo-data";

it("shows one useful empty state and an owner action without a zero count", () => {
  const markup = renderToStaticMarkup(
    <MemoriesTab profile={DEMO_SAM_DATA.profile} memories={[]} canEdit onAddMemory={async () => null} />,
  );

  expect(markup).toContain("No memories yet. Save a favorite moment from your travels.");
  expect(markup).toContain("Add memory");
  expect(markup).not.toContain("0 COLLECTIBLE MEMORIES");
});

it("links memory cards by stable memory ID", () => {
  const memory = {
    id: "0194c3e0-0a3b-7a12-8abc-0123456789ab",
    serialNumber: 1,
    title: "Kyoto",
    placeName: "Kyoto",
    countryCode: "JP",
    note: "",
  };
  const markup = renderToStaticMarkup(
    <MemoriesTab profile={DEMO_SAM_DATA.profile} memories={[memory]} />,
  );

  expect(markup).toContain(`href="/@${DEMO_SAM_DATA.profile.username}/memory/${memory.id}"`);
});

it("shows a designed placeholder, not a sample photo, for a real memory without one", () => {
  const memory = { id: "0194c3e0-0a3b-7a12-8abc-0123456789ab", serialNumber: 1, title: "Golden Gate bridge",
    placeName: "San Francisco", countryCode: "US", note: "" };
  const real = { ...DEMO_SAM_DATA.profile, id: "0aaa0000-0000-4000-8000-000000000001" };
  const markup = renderToStaticMarkup(<MemoriesTab profile={real} memories={[memory]} canEdit onUpdateMemory={async () => null} />);
  expect(markup).not.toContain("kyoto.jpg");
  expect(markup).toContain('aria-label="Golden Gate bridge, United States"');
  expect(markup).toContain('aria-label="Edit memory Golden Gate bridge"');

  const demo = renderToStaticMarkup(<MemoriesTab profile={DEMO_SAM_DATA.profile} memories={[memory]} />);
  expect(demo).toContain("/assets/samples/kyoto.jpg");
  expect(demo).toContain('loading="lazy"');
});
