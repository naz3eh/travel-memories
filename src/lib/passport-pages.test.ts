import { describe, expect, it } from "vitest";
import { getPassportPageView, passportSwipeDirection, turnPassportPage } from "./passport-pages";

describe("passport pagination", () => {
  it("turns both ways in single-page mode and stops at the cover and last page", () => {
    expect(getPassportPageView(0, 3, true)).toEqual({ index: 0, count: 3, firstPage: 0, lastPage: 0 });
    expect(turnPassportPage(0, 3, true, -1)).toBe(0);
    expect(turnPassportPage(0, 3, true, 1)).toBe(1);
    expect(turnPassportPage(1, 3, true, 1)).toBe(2);
    expect(turnPassportPage(2, 3, true, 1)).toBe(2);
    expect(turnPassportPage(2, 3, true, -1)).toBe(1);
  });

  it("keeps a narrow page in view when expanded and does not number the blank half of a spread", () => {
    expect(getPassportPageView(3, 5, false)).toEqual({ index: 1, count: 3, firstPage: 2, lastPage: 3 });
    expect(turnPassportPage(3, 5, false, 1)).toBe(4);
    expect(getPassportPageView(4, 5, false)).toEqual({ index: 2, count: 3, firstPage: 4, lastPage: 4 });
    expect(turnPassportPage(4, 5, false, -1)).toBe(2);
    expect(getPassportPageView(4, 3, false).firstPage).toBe(2);
  });

  it("turns on deliberate horizontal swipes without treating taps or vertical scrolls as turns", () => {
    expect(passportSwipeDirection(-80, 15)).toBe(1);
    expect(passportSwipeDirection(80, -15)).toBe(-1);
    expect(passportSwipeDirection(10, 2)).toBe(0);
    expect(passportSwipeDirection(-75, -100)).toBe(0);
    expect(passportSwipeDirection(70, 65)).toBe(0);
  });
});
