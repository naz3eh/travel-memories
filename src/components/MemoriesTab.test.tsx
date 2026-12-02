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
