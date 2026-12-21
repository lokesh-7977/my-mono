/**
 * One booking rollup, used per trek (popular treks) and per package
 * (trek package listing, sort=bookings_desc).
 * apps/docs/checklists/done/master-trek/popular-treks-checklist.md §3, §4c
 */
import type { BookingStatus } from "@mono/database";
import {
  countBookingsBySchedule,
  findSchedulesWithTrek,
} from "../repositories/booking-stats.repository.js";

/** Paid or finished bookings only; PENDING and CANCELLED do not count. */
export const QUALIFYING_BOOKING_STATUSES: BookingStatus[] = ["CONFIRMED", "COMPLETED"];
/** Rolling lookback, so "popular" means popular now. */
export const POPULAR_WINDOW_DAYS = 90;
/** A trek needs this many qualifying bookings before it can be "popular". */
export const POPULAR_MIN_BOOKINGS = 3;

export type BookingRollup = {
  byPackage: Map<string, number>;
  byTrek: Map<string, number>;
};

export const rollUpBookings = (
  counts: { scheduleId: string; count: number }[],
  schedules: { id: string; packageId: string; masterTrekId: string }[],
): BookingRollup => {
  const scheduleById = new Map(schedules.map((schedule) => [schedule.id, schedule]));
  const byPackage = new Map<string, number>();
  const byTrek = new Map<string, number>();

  for (const { scheduleId, count } of counts) {
    const schedule = scheduleById.get(scheduleId);
    if (!schedule) continue;

    byPackage.set(schedule.packageId, (byPackage.get(schedule.packageId) ?? 0) + count);
    byTrek.set(schedule.masterTrekId, (byTrek.get(schedule.masterTrekId) ?? 0) + count);
  }

  return { byPackage, byTrek };
};

/** Computed live on each request; booking volume is small enough for now. */
const loadBookingCounts = async (now: Date): Promise<BookingRollup> => {
  const since = new Date(now.getTime() - POPULAR_WINDOW_DAYS * 24 * 60 * 60 * 1000);
  const counts = await countBookingsBySchedule(QUALIFYING_BOOKING_STATUSES, since);
  const schedules = await findSchedulesWithTrek(counts.map((c) => c.scheduleId));

  return rollUpBookings(counts, schedules);
};

let cached: { expires: number; result: Promise<BookingRollup> } | undefined;
export const invalidateBookingCounts = () => { cached = undefined; };
export const getBookingCounts = (now?: Date): Promise<BookingRollup> => {
  if (now) return loadBookingCounts(now);
  const time = Date.now();
  if (cached && time < cached.expires) return cached.result;
  const result = loadBookingCounts(new Date(time)).catch(error => {
    if (cached?.result === result) cached = undefined;
    throw error;
  });
  cached = { expires: time + 180000, result };
  return result;
};
