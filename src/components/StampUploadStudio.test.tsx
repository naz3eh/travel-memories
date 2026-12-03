import { renderToStaticMarkup } from "react-dom/server";
import React from "react";
import { expect, it, vi } from "vitest";
import { StampUploadStudio } from "./StampUploadStudio";

// Radix portals render nothing on the server; render dialog parts inline instead.
vi.mock("@/components/ui/dialog", () => ({
  Dialog: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  DialogContent: ({ children }: { children: React.ReactNode }) => <div role="dialog">{children}</div>,
  DialogTitle: ({ children, className }: { children: React.ReactNode; className?: string }) => <h2 className={className}>{children}</h2>,
  DialogDescription: ({ children, className }: { children: React.ReactNode; className?: string }) => <p className={className}>{children}</p>,
}));

it("starts with an empty required stamp date and explains what to enter", () => {
  const markup = renderToStaticMarkup(<StampUploadStudio onSave={() => true} onClose={() => {}} />);

  expect(markup).toContain("Stamp Date (required)");
  expect(markup).toMatch(/<input[^>]*type="date"[^>]*required=""[^>]*value=""/);
  expect(markup).toContain("Enter the date shown on the stamp.");
  expect(markup).toMatch(/<button[^>]*disabled=""[^>]*>(?:(?!<\/button>).)*Review safe copy/);
});

it("associates visible metadata labels with their controls", () => {
  const markup = renderToStaticMarkup(<StampUploadStudio onSave={() => true} onClose={() => {}} />);
  expect(markup).toContain("Country");
  expect(markup).toContain('role="combobox"');
  for (const [label, tag] of [["Direction", "select"], ["Port / Airport", "input"]]) {
    const id = markup.match(new RegExp('<label[^>]*\\sfor="([^"]+)"[^>]*>' + label + '</label>'))?.[1];
    expect(id).toBeTruthy();
    expect(markup).toMatch(new RegExp('<' + tag + '[^>]*\\sid="' + id + '"'));
  }
});
