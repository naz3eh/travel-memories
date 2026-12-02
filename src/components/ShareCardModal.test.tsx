import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEMO_MAYA_DATA } from "@/lib/demo-data";
import { calculateTravellerScore } from "@/lib/scoring";

const mocks = vi.hoisted(() => ({
  usePassports: vi.fn(),
  usePalette: vi.fn(),
  ensureStoredCard: vi.fn(),
}));

vi.mock("@/lib/passport-store", () => ({ usePassports: mocks.usePassports }));
vi.mock("@/components/PaletteProvider", () => ({ usePalette: mocks.usePalette }));
vi.mock("@/lib/stored-share-cards", () => ({ ensureStoredCard: mocks.ensureStoredCard }));

import { fallbackToIntent, ShareCardModal, ShareCardPreparationStatus } from "./ShareCardModal";

describe("ShareCardModal fallback states", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.usePassports.mockReturnValue({ themeMode: "day" });
    mocks.usePalette.mockReturnValue("a");
  });

  it("renders safely before a versionless profile has a prepared card", () => {
    const profile = {
      ...DEMO_MAYA_DATA.profile,
      visibility: "public" as const,
      shareCardDataVersion: undefined,
    };

    const markup = renderToStaticMarkup(
      <ShareCardModal profile={profile} score={calculateTravellerScore(DEMO_MAYA_DATA)} onClose={() => {}} />,
    );

    expect(markup).toContain("Preparing your share card");
  });

  it("shows a retry action for an errored preparation", () => {
    const markup = renderToStaticMarkup(
      <ShareCardPreparationStatus status="error" onRetry={() => {}} />,
    );

    expect(markup).toContain("Your card couldn’t be saved");
    expect(markup).toContain("Try again");
  });

  it("preserves cancellation and navigates to the intent after other share errors", () => {
    const navigate = vi.fn();
    const cancellation = new Error("cancelled");
    cancellation.name = "AbortError";
    fallbackToIntent(cancellation, navigate);
    fallbackToIntent({ name: "AbortError" }, navigate);
    expect(navigate).not.toHaveBeenCalled();

    fallbackToIntent(new Error("share failed"), navigate);
    expect(navigate).toHaveBeenCalledOnce();
  });
});
