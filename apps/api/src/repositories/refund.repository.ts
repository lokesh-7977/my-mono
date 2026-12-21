/**
 * Refunds owed on a payment. A cancellation sets refundStatus PENDING in its own
 * transaction; services/refund.service.ts then moves it
 * PENDING -> PROCESSING -> PROCESSED, or FAILED to be tried again.
 */
import type { RefundStatus } from "@mono/database";
import { prisma, type TransactionClient } from "../utils/prisma.js";

const MINUTE = 60_000;
/** A refund in progress is looked at again after this long (worker died, or the bank is still busy). */
const PROCESSING_LEASE_MS = 10 * MINUTE;
const RETRY_FAILED_AFTER_MS = 60 * MINUTE;

/** Marks the successful payments of these bookings to be refunded in full, inside the caller's transaction. */
export const markPaymentsForRefund = async (tx: TransactionClient, bookingIds: string[]) => {
  const payments = await tx.payment.findMany({
    where: {
      bookingId: { in: bookingIds },
      status: "SUCCESS",
      OR: [{ refundStatus: null }, { refundStatus: { isSet: false } }],
    },
    select: { id: true, amountPaise: true },
  });

  for (const { id, amountPaise } of payments) {
    await tx.payment.update({ where: { id }, data: { refundStatus: "PENDING", refundAmountPaise: amountPaise } });
  }

  return payments.map(({ id }) => id);
};

export const findDueRefunds = async (now = new Date(), limit = 50): Promise<string[]> => {
  const payments = await prisma.payment.findMany({
    where: {
      status: "SUCCESS",
      OR: [
        { refundStatus: "PENDING" },
        { refundStatus: "PROCESSING", refundAttemptedAt: { lte: new Date(now.getTime() - PROCESSING_LEASE_MS) } },
        { refundStatus: "FAILED", refundAttemptedAt: { lte: new Date(now.getTime() - RETRY_FAILED_AFTER_MS) } },
      ],
    },
    orderBy: { updatedAt: "asc" },
    take: limit,
    select: { id: true },
  });

  return payments.map(({ id }) => id);
};

/** Takes one refund for this worker; null when it is done or another worker has it. */
export const claimRefund = async (paymentId: string) => {
  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    select: { id: true, refundStatus: true, refundAttemptedAt: true, refundAmountPaise: true, gatewayPaymentId: true, updatedAt: true },
  });

  if (!payment?.refundStatus || payment.refundStatus === "PROCESSED") return null;

  const now = new Date();
  const { refundStatus, refundAttemptedAt, updatedAt, ...refund } = payment;
  if (refundStatus === "PROCESSING" && refundAttemptedAt && now.getTime() - refundAttemptedAt.getTime() < PROCESSING_LEASE_MS) return null;

  const claim = await prisma.payment.updateMany({
    where: { id: paymentId, status: "SUCCESS", refundStatus, updatedAt },
    data: { refundStatus: "PROCESSING", refundAttemptedAt: now },
  });

  return claim.count === 1 ? { ...refund, previousStatus: refundStatus } : null;
};

export const saveRefundResult = async (paymentId: string, refundStatus: RefundStatus, gatewayRefundId: string | null) => {
  await prisma.payment.update({
    where: { id: paymentId },
    data: {
      refundStatus,
      gatewayRefundId,
      ...(refundStatus === "PROCESSED" && { status: "REFUNDED", refundedAt: new Date() }),
    },
  });
};
