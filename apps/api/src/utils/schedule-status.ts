import type { PackageScheduleDisplayStatus } from "../types/package.js";

/** The status the departure calendar shows, worked out from the stored one, the dates and the seats. */
export const scheduleDisplayStatus = (
  schedule: { status: string; endDate: Date; bookingEndDate: Date | null; availableSeats: number },
  now = new Date(),
): PackageScheduleDisplayStatus => {
  if (schedule.status === "CANCELLED") return "CANCELLED";
  if (schedule.status === "DRAFT") return "NEW";
  if (schedule.endDate < now) return "COMPLETED";
  if (schedule.bookingEndDate && schedule.bookingEndDate < now) return "CLOSED";
  return schedule.availableSeats <= 0 ? "SOLD_OUT" : "AVAILABLE";
};
