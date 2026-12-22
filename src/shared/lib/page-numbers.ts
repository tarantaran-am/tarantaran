// What the pagination shows: every page number while they are few, otherwise the first, the last and the ones
// around the current page, with "gap" where some are skipped. A gap never hides a single page.
const MAX_WITHOUT_GAPS = 7;

export function pageNumbers(page: number, totalPages: number): (number | "gap")[] {
  if (totalPages <= MAX_WITHOUT_GAPS) return Array.from({ length: totalPages }, (_, index) => index + 1);

  const start = Math.max(2, Math.min(page - 1, totalPages - 4));
  const end = Math.min(totalPages - 1, Math.max(page + 1, 5));
  const from = start === 3 ? 2 : start;
  const to = end === totalPages - 2 ? totalPages - 1 : end;
  const middle = Array.from({ length: to - from + 1 }, (_, index) => from + index);
  return [
    1,
    ...(from > 2 ? ["gap" as const] : []),
    ...middle,
    ...(to < totalPages - 1 ? ["gap" as const] : []),
    totalPages,
  ];
}
