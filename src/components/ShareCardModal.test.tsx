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
// Radix portals render nothing on the server; render dialog parts inline instead.
vi.mock("@/components/ui/dialog", () => ({
  Dialog: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  DialogContent: ({ children }: { children: React.ReactNode }) => <div role="dialog">{children}</div>,
  DialogTitle: ({ children, className }: { children: React.ReactNode; className?: string }) => <h2 className={className}>{children}</h2>,
  DialogDescription: ({ children, className }: { children: React.ReactNode; className?: string }) => <p className={className}>{children}</p>,
}));

import { NativeShareIntentFallback, ShareCardModal, ShareCardPreparationStatus } from "./ShareCardModal";

describe("ShareCardModal fallback states", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.usePassports.mockReturnValue({ themeMode: "day" });
    mocks.usePalette.mockReturnValue("c");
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

  it("offers an explicit X composer after a native share attempt", () => {
    const markup = renderToStaticMarkup(
      <NativeShareIntentFallback href="https://x.com/intent/post?text=draft" visible />,
    );

    expect(markup).toContain('href="https://x.com/intent/post?text=draft"');
    expect(markup).toContain(">Open X</a>");
  });
});
