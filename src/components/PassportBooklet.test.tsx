import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { PassportBooklet } from "./PassportBooklet";
import { DEMO_SAM_DATA } from "@/lib/demo-data";

it("renders labelled controls, an announced position and distinguishable stamp labels", () => {
  const markup = renderToStaticMarkup(
    <PassportBooklet profile={DEMO_SAM_DATA.profile} stamps={DEMO_SAM_DATA.stamps} />,
  );

  expect(markup).toContain('aria-pressed="true"');
  expect(markup).toContain('aria-pressed="false"');
  expect(markup).toContain('aria-keyshortcuts="ArrowLeft"');
  expect(markup).toContain('aria-keyshortcuts="ArrowRight"');
  expect(markup).toContain('aria-disabled="true"');
  expect(markup).toContain('role="status"');
  expect(markup).toContain('aria-label="Stamps on page 1"');
  expect(markup).toContain('alt="Japan real immigration entry stamp"');
  expect(markup).toContain('alt="Japan real immigration exit stamp"');
  expect(markup).toContain('aria-label="Verified real ink"');
  expect(markup).not.toContain('Verified ink</span>');
  expect(markup).toContain('class="sr-only">Spread 1 of');
  expect(markup).not.toContain("With page controls focused");
  expect(markup).not.toContain("Cover and page 1");
});

it("exposes a labelled stamp list instead of the pagination controls in Grid view", () => {
  const markup = renderToStaticMarkup(
    <PassportBooklet
      profile={{ ...DEMO_SAM_DATA.profile, preferredAlbumView: "grid" }}
      stamps={DEMO_SAM_DATA.stamps}
    />,
  );
  expect(markup).toContain('aria-label="Stamp grid"');
  expect(markup).not.toContain('aria-keyshortcuts=');
});

it("shows one stamp empty state and an owner upload action", () => {
  const markup = renderToStaticMarkup(
    <PassportBooklet
      profile={DEMO_SAM_DATA.profile}
      stamps={[]}
      canEdit
      onOpenUpload={() => {}}
    />,
  );

  expect(markup).toContain("No stamps yet. Start your passport with a real border stamp.");
  expect(markup).toContain("Upload your first stamp");
  expect(markup).not.toContain("Grid (0)");
});
