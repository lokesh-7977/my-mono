/** Cancelling a departure that has bookings (my-activities-checklist.md §3). */
import { uuidv7 } from "uuidv7";
import { prisma } from "../utils/prisma.js";
import { CustomError } from "../utils/custom-error.js";
import { toRupees } from "../utils/money.js";
import { tableWindow, type TableQuery } from "../utils/table-page.js";
import { markPaymentsForRefund } from "./refund.repository.js";

const requestSelect = {
  id: true,
  scheduleId: true,
  requestedByUserId: true,
  reason: true,
  status: true,
  reviewNote: true,
  reviewedAt: true,
  createdAt: true,
} as const;

const packageTitle = (pkg: { title: string | null; masterTrek: { name: string } }) => pkg.title ?? pkg.masterTrek.name;

export const findDepartureForCancellation = async (scheduleId: string) => {
  const schedule = await prisma.packageSchedule.findUnique({
    where: { id: scheduleId },
    select: {
      id: true,
      packageId: true,
      status: true,
      startDate: true,
      package: {
        select: {
          title: true,
          createdByUserId: true,
          teamId: true,
          masterTrek: { select: { name: true } },
          createdBy: { select: { email: true } },
          team: { select: { createdBy: { select: { email: true } } } },
        },
      },
      _count: { select: { bookings: { where: { status: { in: ["PENDING", "CONFIRMED"] } } } } },
    },
  });

  if (!schedule) return null;

  const { _count, package: pkg, ...departure } = schedule;

  return {
    ...departure,
    package: { createdByUserId: pkg.createdByUserId, teamId: pkg.teamId },
    title: packageTitle(pkg),
    activeBookings: _count.bookings,
    /** The team's owner for a team package, else the guide. */
    ownerEmail: pkg.team?.createdBy.email ?? pkg.createdBy.email,
  };
};

export const createCancellationRequest = async (scheduleId: string, userId: string, reason: string) => {
  return prisma.$transaction(async (tx) => {
    // Writing the departure makes two simultaneous requests conflict.
    await tx.packageSchedule.updateMany({ where: { id: scheduleId }, data: { updatedAt: new Date() } });

    if (await tx.departureCancellationRequest.count({ where: { scheduleId, status: "PENDING" } })) {
      throw new CustomError("This departure already has an open cancellation request", 409);
    }

    return tx.departureCancellationRequest.create({
      data: { id: uuidv7(), scheduleId, requestedByUserId: userId, reason },
      select: requestSelect,
    });
  });
};

export const findCancellationRequest = async (id: string) => {
  const request = await prisma.departureCancellationRequest.findUnique({ where: { id }, select: requestSelect });
  if (!request) return null;

  return {
    ...request,
    requestedBy: await prisma.user.findUnique({ where: { id: request.requestedByUserId }, select: { name: true, email: true } }),
  };
};

/** Oldest first, with what staff need to decide: the departure and what is at stake. */
export const findCancellationRequests = async (query: TableQuery & { status: "PENDING" | "APPROVED" | "REJECTED" }) => {
  const requests = await prisma.departureCancellationRequest.findMany({
    where: { status: query.status },
    ...tableWindow(query),
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: {
      ...requestSelect,
      schedule: {
        select: {
          startDate: true,
          endDate: true,
          package: { select: { id: true, title: true, teamId: true, masterTrek: { select: { name: true } } } },
          bookings: {
            where: { status: { in: ["PENDING", "CONFIRMED"] } },
            select: { status: true, adultCount: true, childCount: true, payments: { where: { status: "SUCCESS" }, select: { amountPaise: true } } },
          },
        },
      },
    },
  });
  const users = await prisma.user.findMany({
    where: { id: { in: requests.map(({ requestedByUserId }) => requestedByUserId) } },
    select: { id: true, name: true, email: true },
  });
  const userById = new Map(users.map((user) => [user.id, user]));

  return requests.map(({ schedule: { package: pkg, bookings, ...departure }, requestedByUserId, ...request }) => ({
    ...request,
    requestedBy: userById.get(requestedByUserId) ?? null,
    package: { id: pkg.id, title: packageTitle(pkg), teamId: pkg.teamId },
    departure: {
      ...departure,
      confirmedBookings: bookings.filter(({ status }) => status === "CONFIRMED").length,
      pendingBookings: bookings.filter(({ status }) => status === "PENDING").length,
      trekkers: bookings.reduce((sum, { adultCount, childCount }) => sum + adultCount + childCount, 0),
      refundAmount: toRupees(bookings.flatMap(({ payments }) => payments).reduce((sum, { amountPaise }) => sum + amountPaise, 0)),
    },
  }));
};

export const rejectCancellationRequest = async (id: string, reviewerId: string, note: string): Promise<boolean> => {
  const { count } = await prisma.departureCancellationRequest.updateMany({
    where: { id, status: "PENDING" },
    data: { status: "REJECTED", reviewedByUserId: reviewerId, reviewNote: note, reviewedAt: new Date() },
  });

  return count === 1;
};

/**
 * Cancels a departure with its bookings and marks every successful payment for
 * a full refund, all or nothing. Null when it has started, finished or was
 * already cancelled. The caller sends the refunds and notices afterwards; the
 * periodic jobs finish them if it dies first.
 */
export const cancelDeparture = async (
  scheduleId: string,
  reason: string,
  review?: { reviewerId: string; note?: string },
): Promise<{ cancelledBookings: number; refundPaymentIds: string[] } | null> => {
  return prisma.$transaction(async (tx) => {
    const now = new Date();
    const claim = await tx.packageSchedule.updateMany({
      where: { id: scheduleId, status: { notIn: ["CANCELLED", "COMPLETED"] }, startDate: { gt: now } },
      data: { status: "CANCELLED", cancelledAt: now, cancellationReason: reason, recoveryDeadline: null },
    });

    if (claim.count !== 1) return null;

    const bookings = await tx.packageBooking.findMany({
      where: { scheduleId, status: { in: ["PENDING", "CONFIRMED"] } },
      select: { id: true, status: true },
    });
    const ids = bookings.map(({ id }) => id);

    await tx.packageBooking.updateMany({
      where: { id: { in: ids } },
      data: { status: "CANCELLED", cancelledAt: now, cancellationReason: reason },
    });
    // An unpaid booking was never a place on the trek, so it gets no email.
    await tx.packageBooking.updateMany({
      where: { id: { in: bookings.filter(({ status }) => status === "CONFIRMED").map(({ id }) => id) } },
      data: { cancelNoticeDueAt: now },
    });
    const refundPaymentIds = await markPaymentsForRefund(tx, ids);

    await tx.departureCancellationRequest.updateMany({
      where: { scheduleId, status: "PENDING" },
      data: { status: "APPROVED", reviewedByUserId: review?.reviewerId ?? null, reviewNote: review?.note ?? null, reviewedAt: now },
    });

    return { cancelledBookings: ids.length, refundPaymentIds };
  }, { timeout: 30_000 });
};

export type CancelNotice = {
  id: string;
  email: string;
  firstName: string | null;
  title: string;
  startDate: Date;
  reason: string | null;
  refundAmount: number;
  currency: string;
  dueAt: Date;
};

/** Cancelled bookings whose trekker still has to be told. */
export const findDueCancelNotices = async (now = new Date(), limit = 50): Promise<CancelNotice[]> => {
  const bookings = await prisma.packageBooking.findMany({
    where: { status: "CANCELLED", cancelNoticeDueAt: { gt: new Date(0), lte: now } },
    orderBy: { cancelNoticeDueAt: "asc" },
    take: limit,
    select: {
      id: true,
      email: true,
      firstName: true,
      currency: true,
      cancellationReason: true,
      cancelNoticeDueAt: true,
      user: { select: { email: true, name: true } },
      payments: { where: { refundStatus: { in: ["PENDING", "PROCESSING", "PROCESSED", "FAILED"] } }, select: { refundAmountPaise: true } },
      schedule: { select: { startDate: true, package: { select: { title: true, masterTrek: { select: { name: true } } } } } },
    },
  });

  return bookings.map((booking) => ({
    id: booking.id,
    email: booking.email ?? booking.user.email,
    firstName: booking.firstName ?? booking.user.name,
    title: packageTitle(booking.schedule.package),
    startDate: booking.schedule.startDate,
    reason: booking.cancellationReason,
    refundAmount: toRupees(booking.payments.reduce((sum, { refundAmountPaise }) => sum + (refundAmountPaise ?? 0), 0)),
    currency: booking.currency,
    dueAt: booking.cancelNoticeDueAt!,
  }));
};

/** Pushes the notice an hour ahead, which is also when a failed email is tried again. */
export const claimCancelNotice = async ({ id, dueAt }: Pick<CancelNotice, "id" | "dueAt">): Promise<boolean> => {
  const { count } = await prisma.packageBooking.updateMany({
    where: { id, cancelNoticeDueAt: dueAt },
    data: { cancelNoticeDueAt: new Date(Date.now() + 60 * 60 * 1000) },
  });

  return count === 1;
};

export const clearCancelNotice = async (bookingId: string) => {
  await prisma.packageBooking.update({ where: { id: bookingId }, data: { cancelNoticeDueAt: null } });
};
