const MONTH_DAY = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });

/** "Oct 12 - Oct 17, 2023"; both years shown when the range crosses a year. */
export function formatDateRange(start: string | Date, end: string | Date): string {
  const from = new Date(start);
  const to = new Date(end);
  const sameYear = from.getFullYear() === to.getFullYear();
  const left = sameYear ? MONTH_DAY.format(from) : `${MONTH_DAY.format(from)}, ${from.getFullYear()}`;
  return `${left} - ${MONTH_DAY.format(to)}, ${to.getFullYear()}`;
}
