import { notifyStaff } from "../lib/email.service.js";
import { razorpay } from "../lib/razorpay.service.js";
import { claimRefund, findDueRefunds, saveRefundResult } from "../repositories/refund.repository.js";
import { bestEffort } from "../utils/best-effort.js";
import { logger } from "../utils/logger.js";
import { toRupees } from "../utils/money.js";

/**
 * Returns one payment's money through Razorpay. Safe to call again at any time:
 * the payment is claimed first, and what the gateway already refunded (a lost
 * response, or a refund made by hand in its dashboard) is never sent twice.
 */
export const processRefund = async (paymentId: string): Promise<void> => {
  const refund = await claimRefund(paymentId);
  if (!refund) return;

  const { gatewayPaymentId, refundAmountPaise } = refund;

  try {
    if (!gatewayPaymentId || !refundAmountPaise) throw new Error("Payment has no gateway payment or refund amount");

    const { items } = await razorpay.payments.fetchMultipleRefund(gatewayPaymentId, {});
    const refunds = items.filter(({ status }) => status !== "failed");
    const rest = refundAmountPaise - refunds.reduce((sum, { amount }) => sum + Number(amount), 0);

    if (rest > 0) {
      refunds.push(await razorpay.payments.refund(gatewayPaymentId, {
        amount: rest, speed: "normal", notes: { paymentId },
      }));
    }

    const latest = refunds[refunds.length - 1]!;
    if (latest.status === "failed") throw new Error("Refund was refused by the gateway");

    const done = refunds.every(({ status }) => status === "processed");
    await saveRefundResult(paymentId, done ? "PROCESSED" : "PROCESSING", latest.id);
    logger.info({ paymentId, refundId: latest.id, done }, "Refund sent");
  } catch (error) {
    logger.error({ error, paymentId }, "Refund failed; it will be tried again");
    await saveRefundResult(paymentId, "FAILED", null);

    if (refund.previousStatus !== "FAILED") {
      await bestEffort("Refund failure email failed", () => notifyStaff("A refund failed", [
        `Payment ${paymentId} (Razorpay ${gatewayPaymentId ?? "unknown"}) could not be refunded: INR ${toRupees(refundAmountPaise ?? 0)}.`,
        "It is tried again every hour. Check the Razorpay balance, or refund it in the Razorpay dashboard: the next attempt notices that and closes it.",
      ]));
    }
  }
};

export const processDueRefunds = async (): Promise<void> => {
  for (const paymentId of await findDueRefunds()) {
    await bestEffort("Refund attempt failed", () => processRefund(paymentId));
  }
};
