import type { ItineraryType } from "@mono/database";

/**
 * One itinerary model for master trek routes and packages
 * (master-trek-routes-checklist.md §2, package-create-checklist.md §4):
 *
 * - MULTI_DAY: items are days; `dayNumber` is the day.
 * - SINGLE_DAY: items are timed stops through one day; `dayNumber` is the
 *   stop's order (1, 2, 3...) and `time` its time of day ("06:00").
 *
 * Keeping the order in `dayNumber` keeps the unique (parent, dayNumber) index
 * and the ordering for both kinds, so a single-day route's template loads into
 * a single-day package itinerary unchanged.
 */

/** "HH:MM", 24-hour. */
export const TIME_OF_DAY = /^([01]\d|2[0-3]):[0-5]\d$/;

export const TIME_OF_DAY_MESSAGE = "Use a 24-hour time, e.g. 06:00";

type Item = { dayNumber: number; time?: string | null };

/** Problems with items for the given type; empty when valid. */
export const itineraryProblems = (type: ItineraryType, items: Item[]): string[] => {
  if (type === "MULTI_DAY") {
    return items.some((item) => item.time)
      ? ["time is only for single-day itineraries (timed stops)"]
      : [];
  }

  const problems: string[] = [];
  const ordered = [...items].sort((a, b) => a.dayNumber - b.dayNumber);

  if (ordered.some((item) => !item.time)) {
    problems.push("Every stop of a single-day itinerary needs a time");
  }

  for (let i = 1; i < ordered.length; i++) {
    const previous = ordered[i - 1]!.time;
    const current = ordered[i]!.time;

    if (previous && current && current < previous) {
      problems.push("Stop times must follow the stops' order");
      break;
    }
  }

  return problems;
};

/** A package's duration after its itinerary changed. Hours are for single-day treks, so a multi-day itinerary clears them. */
export const itineraryDuration = (type: ItineraryType, itemCount: number) => ({
  durationDays: durationDaysFor(type, itemCount),
  ...(type === "MULTI_DAY" && itemCount > 0 && { durationHours: null }),
});

/** Days a package counts as in filters and lists: a single-day itinerary is 1 day. */
export const durationDaysFor = (type: ItineraryType, itemCount: number): number | null =>
  itemCount === 0 ? null : type === "SINGLE_DAY" ? 1 : itemCount;
