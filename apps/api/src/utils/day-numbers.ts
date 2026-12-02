/** The database allows each day number once per itinerary. */
export const hasUniqueDayNumbers = (days: { dayNumber: number }[]): boolean =>
  new Set(days.map((day) => day.dayNumber)).size === days.length;

export const DUPLICATE_DAY_MESSAGE = "Day numbers must be unique";
