import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { StampUploadStudio } from "./StampUploadStudio";

it("starts with an empty required stamp date and explains what to enter", () => {
  const markup = renderToStaticMarkup(<StampUploadStudio onSave={() => true} onClose={() => {}} />);

  expect(markup).toContain("Stamp Date (required)");
  expect(markup).toMatch(/<input[^>]*type="date"[^>]*required=""[^>]*value=""/);
  expect(markup).toContain("Enter the date shown on the stamp.");
  expect(markup).toMatch(/<button[^>]*disabled=""[^>]*>(?:(?!<\/button>).)*Review safe copy/);
});

it("associates visible metadata labels with their controls", () => {
  const markup = renderToStaticMarkup(<StampUploadStudio onSave={() => true} onClose={() => {}} />);
  for (const [label, tag] of [["Country", "select"], ["Direction", "select"], ["Port / Airport", "input"]]) {
    const id = markup.match(new RegExp('<label for="([^"]+)"[^>]*>' + label + '</label>'))?.[1];
    expect(id).toBeTruthy();
    expect(markup).toContain('<' + tag + ' id="' + id + '"');
  }
});
