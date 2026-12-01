import type { Stamp } from "./types";

/** Keep a country's entry/exit pairs together, even when uploads arrive out of order. */
export function buildPassportStampPages(stamps: Stamp[]): Stamp[][] {
  const countries = new Map<string, Stamp[]>();
  for (const stamp of stamps) {
    if (stamp.isHidden) continue;
    const group = countries.get(stamp.countryCode) ?? [];
    group.push(stamp);
    countries.set(stamp.countryCode, group);
  }
  const pages: Stamp[][] = [];
  let page: Stamp[] = [];
  const date = (stamp: Stamp) => stamp.stampedDate ?? `${stamp.yearOnly ?? 9999}-01-01`;
  for (const group of countries.values()) {
    group.sort((a, b) => date(a).localeCompare(date(b)));
    const days = new Map<string, Stamp[]>();
    for (const stamp of group) {
      const day = days.get(date(stamp)) ?? [];
      day.push(stamp);
      days.set(date(stamp), day);
    }
    let pending: Stamp | undefined;
    const units: Stamp[][] = [];
    for (const day of days.values()) {
      const entries = day.filter(stamp => stamp.direction === "entry");
      const exits = day.filter(stamp => stamp.direction === "exit");
      const complete = day.filter(stamp => stamp.direction === "both");
      // A complete visit is a boundary, not a bridge between unmatched records.
      if (complete.length) {
        if (pending) units.push([pending]);
        pending = undefined;
        units.push(...complete.map(stamp => [stamp]));
      }
      // Close an earlier visit before considering today's re-entry. Upload order
      // alone cannot tell an arrival from a return on the same calendar date.
      if (pending && exits.length) {
        units.push([pending, exits.shift()!]);
        pending = undefined;
      }
      for (const entry of entries) {
        if (pending) units.push([pending]);
        pending = undefined;
        if (exits.length) units.push([entry, exits.shift()!]);
        else pending = entry;
      }
      units.push(...exits.map(stamp => [stamp]));
    }
    if (pending) units.push([pending]);
    units.sort((a, b) => date(a[0]).localeCompare(date(b[0])));
    for (const unit of units) {
      if (page.length + unit.length > 4) {
        pages.push(page);
        page = [];
      }
      page.push(...unit);
    }
  }
  if (page.length || !pages.length) pages.push(page);
  return pages;
}

export function getPassportPageView(cursor: number, pageCount: number, singlePage: boolean) {
  const page = Math.max(0, Math.min(cursor, pageCount - 1));
  const index = singlePage ? page : Math.floor(page / 2);
  const count = singlePage ? pageCount : Math.ceil(pageCount / 2);
  const firstPage = singlePage ? page : index * 2;
  const lastPage = singlePage ? page : Math.min(firstPage + 1, pageCount - 1);

  return { index, count, firstPage, lastPage };
}

export function turnPassportPage(cursor: number, pageCount: number, singlePage: boolean, direction: -1 | 1) {
  const { index, count } = getPassportPageView(cursor, pageCount, singlePage);
  const next = index + direction;
  if (next < 0 || next >= count) return cursor;
  return singlePage ? next : next * 2;
}

export function passportSwipeDirection(dx: number, dy: number) {
  if (Math.abs(dx) < 45 || Math.abs(dx) <= Math.abs(dy) * 1.5) return 0;
  return dx < 0 ? 1 : -1;
}
