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
