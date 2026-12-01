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
  const directionOrder = { entry: 0, both: 1, exit: 2 };
  for (const group of countries.values()) {
    group.sort((a, b) => date(a).localeCompare(date(b)) || directionOrder[a.direction] - directionOrder[b.direction]);
    const pending: Stamp[] = [];
    const units: Stamp[][] = [];
    for (const stamp of group) {
      if (stamp.direction === "entry") pending.push(stamp);
      else if (stamp.direction === "exit" && pending.length) units.push([pending.pop()!, stamp]);
      else units.push([stamp]);
    }
    units.push(...pending.map(stamp => [stamp]));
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
