import { describe, expect, it } from "vitest";
import { buildPassportStampPages, getPassportPageView, passportSwipeDirection, turnPassportPage } from "./passport-pages";
import type { Stamp } from "./types";

const stamp = (id: string, countryCode: string, direction: Stamp["direction"], stampedDate: string): Stamp =>
  ({ id, countryCode, direction, stampedDate, kind: "real", portOfEntry: "", inkVerified: true });

describe("passport stamp grouping", () => {
  it("puts shuffled entries and exits together without losing or mutating any stamp", () => {
    const stamps = [
      stamp("jp-exit", "JP", "exit", "2025-04-20"),
      stamp("pt-entry", "PT", "entry", "2025-05-10"),
      stamp("jp-entry", "JP", "entry", "2025-04-10"),
      stamp("pt-exit", "PT", "exit", "2025-05-20"),
    ];
    const before = stamps.map(s => s.id);
    expect(buildPassportStampPages(stamps).map(page => page.map(s => s.id)))
      .toEqual([["jp-entry", "jp-exit", "pt-entry", "pt-exit"]]);
    expect(stamps.map(s => s.id)).toEqual(before);
  });

  it("starts a new leaf rather than splitting a pair across the four-stamp limit", () => {
    const stamps = [
      stamp("jp-entry", "JP", "entry", "2025-04-10"), stamp("jp-exit", "JP", "exit", "2025-04-20"),
      stamp("pt", "PT", "both", "2025-05-10"),
      stamp("ma-entry", "MA", "entry", "2025-06-10"), stamp("ma-exit", "MA", "exit", "2025-06-20"),
    ];
    expect(buildPassportStampPages(stamps).map(page => page.map(s => s.id)))
      .toEqual([["jp-entry", "jp-exit", "pt"], ["ma-entry", "ma-exit"]]);
  });

  it("keeps separate visits in date order and never reintroduces hidden stamps", () => {
    const stamps = [
      stamp("second-exit", "JP", "exit", "2025-06-20"), stamp("first-entry", "JP", "entry", "2024-04-10"),
      { ...stamp("hidden", "MA", "both", "2025-05-01"), isHidden: true },
      stamp("second-entry", "JP", "entry", "2025-06-10"), stamp("first-exit", "JP", "exit", "2024-04-20"),
    ];
    expect(buildPassportStampPages(stamps).flat().map(s => s.id))
      .toEqual(["first-entry", "first-exit", "second-entry", "second-exit"]);
    expect(buildPassportStampPages([])).toEqual([[]]);
  });

  it("does not split same-day pairs when exits were prepended by later uploads", () => {
    const prefix = [stamp("a", "PT", "both", "2024-01-01"), stamp("b", "NP", "both", "2024-02-01"), stamp("c", "MA", "both", "2024-03-01")];
    const exit = stamp("exit", "JP", "exit", "2025-04-10");
    const entry = stamp("entry", "JP", "entry", "2025-04-10");
    expect(buildPassportStampPages([...prefix, exit, entry]).map(page => page.map(s => s.id)))
      .toEqual([["a", "b", "c"], ["entry", "exit"]]);
    const secondExit = { ...exit, id: "second-exit" };
    const secondEntry = { ...entry, id: "second-entry" };
    const repeated = buildPassportStampPages([...prefix, secondExit, secondEntry, exit, entry]);
    expect(repeated.map(page => page.length)).toEqual([3, 4]);
    expect(repeated[1].map(s => s.direction)).toEqual(["entry", "exit", "entry", "exit"]);
  });

  it("closes the previous visit before a same-day return starts the next visit", () => {
    const prefix = [stamp("a", "PT", "both", "2024-01-01"), stamp("b", "NP", "both", "2024-02-01")];
    const visits = [
      stamp("second-exit", "JP", "exit", "2025-04-15"), stamp("second-entry", "JP", "entry", "2025-04-10"),
      stamp("first-exit", "JP", "exit", "2025-04-10"), stamp("first-entry", "JP", "entry", "2025-04-01"),
    ];
    expect(buildPassportStampPages([...prefix, ...visits]).map(page => page.map(s => s.id)))
      .toEqual([["a", "b", "first-entry", "first-exit"], ["second-entry", "second-exit"]]);
  });

  it("does not invent a visit across an intervening entry-and-exit impression", () => {
    const stamps = [
      stamp("entry", "JP", "entry", "2025-04-01"), stamp("complete-visit", "JP", "both", "2025-04-10"),
      stamp("exit", "JP", "exit", "2025-04-15"), stamp("other", "PT", "both", "2024-01-01"),
      stamp("another", "NP", "both", "2024-02-01"),
    ];
    const prefix = stamps.slice(3);
    expect(buildPassportStampPages([...prefix, ...stamps.slice(0, 3)]).map(page => page.map(s => s.id)))
      .toEqual([["other", "another", "entry", "complete-visit"], ["exit"]]);
  });

  it("closes a visit before a separate complete impression on its exit date", () => {
    const prefix = [stamp("a", "PT", "both", "2024-01-01"), stamp("b", "NP", "both", "2024-02-01"), stamp("c", "MA", "both", "2024-03-01")];
    const stamps = [stamp("exit", "JP", "exit", "2025-04-10"), stamp("complete", "JP", "both", "2025-04-10"), stamp("entry", "JP", "entry", "2025-04-01")];
    expect(buildPassportStampPages([...prefix, ...stamps]).map(page => page.map(s => s.id)))
      .toEqual([["a", "b", "c"], ["entry", "exit", "complete"]]);
  });
});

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
