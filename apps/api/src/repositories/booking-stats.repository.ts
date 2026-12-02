/**
 * Booking counts for "popular" rankings
 * (popular-treks-checklist.md §4c, reused by trek-packages-listing-checklist.md).
 * PackageBooking has no packageId, so counts are grouped by schedule and
 * mapped up through PackageSchedule -> Package -> MasterTrek.
 */
import type { BookingStatus } from "@mono/database";
import { prisma } from "../utils/prisma.js";

export const countBookingsBySchedule = async (
  statuses: BookingStatus[],
  since: Date,
): Promise<{ scheduleId: string; count: number }[]> => {
  const groups = await prisma.packageBooking.groupBy({
    by: ["scheduleId"],
    where: {
      status: { in: statuses },
      bookedAt: { gte: since },
    },
    _count: { _all: true },
  });

  return groups.map((group) => ({
    scheduleId: group.scheduleId,
    count: group._count._all,
  }));
};

export const findSchedulesWithTrek = async (
  scheduleIds: string[],
): Promise<{ id: string; packageId: string; masterTrekId: string }[]> => {
  if (!scheduleIds.length) return [];

  const schedules = await prisma.packageSchedule.findMany({
    where: { id: { in: scheduleIds } },
    select: {
      id: true,
      packageId: true,
      package: { select: { masterTrekId: true } },
    },
  });

  return schedules.map((schedule) => ({
    id: schedule.id,
    packageId: schedule.packageId,
    masterTrekId: schedule.package.masterTrekId,
  }));
};
