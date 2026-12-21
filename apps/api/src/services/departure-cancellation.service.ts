/**
 * A departure that has bookings is cancelled in two steps: the vendor asks with
 * a reason, staff approve or reject. Approval refunds every payment in full and
 * tells the trekkers (my-activities-checklist.md §3).
 */
import { notifyStaff, sendNotice } from "../lib/email.service.js";
import {
  cancelDeparture,
  claimCancelNotice,
  clearCancelNotice,
  createCancellationRequest,
  findCancellationRequest,
  findCancellationRequests,
  findDepartureForCancellation,
  findDueCancelNotices,
  rejectCancellationRequest,
} from "../repositories/departure-cancellation.repository.js";
import { bestEffort } from "../utils/best-effort.js";
import { CustomError } from "../utils/custom-error.js";
import { assertCanEditPackage } from "./package-access.service.js";
import { processRefund } from "./refund.service.js";
import { findUnrecoveredDepartures } from "./team-recovery.service.js";

const formatDay = (date: Date) => date.toISOString().slice(0, 10);

export const requestDepartureCancellationService = async (
  userId: string,
  packageId: string,
  scheduleId: string,
  { reason }: { reason: string },
) => {
  const departure = await findDepartureForCancellation(scheduleId);

  if (!departure || departure.packageId !== packageId) {
    throw new CustomError("Package schedule not found", 404);
  }

  await assertCanEditPackage(userId, departure.package, "You are not authorized to manage this package");

  if (departure.startDate <= new Date() || departure.status === "CANCELLED" || departure.status === "COMPLETED") {
    throw new CustomError("Started, completed or cancelled departures cannot be cancelled", 409);
  }

  if (!departure.activeBookings) {
    throw new CustomError("This departure has no bookings; cancel it directly", 409);
  }

  const request = await createCancellationRequest(scheduleId, userId, reason);

  await bestEffort("Cancellation request email failed", () => notifyStaff(`Cancellation requested: ${departure.title}`, [
    `The vendor asks to cancel the departure of ${formatDay(departure.startDate)}, which has ${departure.activeBookings} booking(s).`,
    `Reason: ${reason}`,
    `Request: ${request.id}`,
  ]));

  return request;
};

export const getCancellationRequestsService = findCancellationRequests;

const findOpenRequest = async (requestId: string) => {
  const request = await findCancellationRequest(requestId);

  if (!request) throw new CustomError("Cancellation request not found", 404);
  if (request.status !== "PENDING") throw new CustomError("This request was already decided", 409);

  return request;
};

/** Refunds and emails after a cancellation is saved. Anything that fails here is finished by the periodic jobs. */
export const finishCancellation = async (refundPaymentIds: string[]) => {
  for (const paymentId of refundPaymentIds) {
    await bestEffort("Refund attempt failed", () => processRefund(paymentId));
  }
  await bestEffort("Cancellation notices failed", sendDueCancelNotices);
};

export const approveCancellationRequestService = async (
  reviewerId: string,
  requestId: string,
  { note }: { note?: string },
) => {
  const { scheduleId, reason, requestedBy } = await findOpenRequest(requestId);
  const result = await cancelDeparture(scheduleId, reason, { reviewerId, note });

  if (!result) {
    throw new CustomError("The departure has started, finished or was already cancelled", 409);
  }

  // Not awaited: a full departure can take many gateway calls.
  void finishCancellation(result.refundPaymentIds);

  if (requestedBy) {
    await bestEffort("Cancellation approval email failed", () => sendNotice(requestedBy.email, "Your departure was cancelled", [
      "Scoutripper approved your cancellation request. The trekkers are being told and refunded in full.",
      ...(note ? [`Note: ${note}`] : []),
    ]));
  }

  return { requestId, scheduleId, cancelledBookings: result.cancelledBookings, refunds: result.refundPaymentIds.length };
};

export const rejectCancellationRequestService = async (
  reviewerId: string,
  requestId: string,
  { note }: { note: string },
) => {
  const { scheduleId, requestedBy } = await findOpenRequest(requestId);

  if (!(await rejectCancellationRequest(requestId, reviewerId, note))) {
    throw new CustomError("This request was already decided", 409);
  }

  if (requestedBy) {
    await bestEffort("Cancellation rejection email failed", () => sendNotice(requestedBy.email, "Your cancellation request was declined", [
      "The departure stays open and its bookings stand.",
      `Reason: ${note}`,
    ]));
  }

  return { requestId, scheduleId, status: "REJECTED" as const };
};

/** Cancels and refunds the departures of teams that found no qualified guide in time. */
export const cancelUnrecoveredDepartures = async () => {
  for (const { id, title, startDate, teamName, ownerEmail } of await findUnrecoveredDepartures()) {
    await bestEffort("Cancelling an unrecovered departure failed", async () => {
      const result = await cancelDeparture(id, "The team no longer has a guide qualified for this trek.");
      if (!result) return;

      const lines = [
        `${title} on ${formatDay(startDate)} was cancelled: ${teamName} found no qualified guide in time.`,
        `${result.cancelledBookings} booking(s) were cancelled and every payment is refunded in full.`,
      ];
      await bestEffort("Recovery cancellation email failed", () => sendNotice(ownerEmail, `Departure cancelled: ${title}`, lines));
      await bestEffort("Recovery cancellation staff email failed", () => notifyStaff(`Departure cancelled: ${title}`, lines));
      await finishCancellation(result.refundPaymentIds);
    });
  }
};

/** Emails every trekker whose departure was cancelled; a failed email is tried again an hour later. */
export const sendDueCancelNotices = async () => {
  for (const notice of await findDueCancelNotices()) {
    await bestEffort("Cancellation notice failed", async () => {
      if (!(await claimCancelNotice(notice))) return;

      await sendNotice(notice.email, `Your trek was cancelled: ${notice.title}`, [
        `Hi ${notice.firstName ?? "there"},`,
        `We are sorry: the departure of ${notice.title} on ${formatDay(notice.startDate)} was cancelled.`,
        ...(notice.reason ? [`Reason: ${notice.reason}`] : []),
        ...(notice.refundAmount > 0
          ? [`You get a full refund of ${notice.currency} ${notice.refundAmount} to the payment method you used. Banks usually take 5 to 7 working days.`]
          : []),
      ]);
      await clearCancelNotice(notice.id);
    });
  }
};
