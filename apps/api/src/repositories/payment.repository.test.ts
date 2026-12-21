import { beforeEach, describe, expect, it, vi } from "vitest";
const tx = vi.hoisted(() => ({ payment: { updateMany: vi.fn(), findUnique: vi.fn(), aggregate: vi.fn(), findMany: vi.fn(), update: vi.fn() }, packageBooking: { updateMany: vi.fn(), findUnique: vi.fn(), update: vi.fn() }, packageSchedule: { updateMany: vi.fn() } }));
vi.mock("../utils/prisma.js", () => ({ prisma: { $transaction: (fn: (value: typeof tx) => unknown) => fn(tx) } }));
const { completePaymentAndConfirmBooking } = await import("./payment.repository.js");
const settle = () => completePaymentAndConfirmBooking("p1", "b1", "s1", 2, "pay_1");
beforeEach(() => {
  vi.resetAllMocks();
  tx.payment.updateMany.mockResolvedValue({ count: 1 });
  tx.payment.findUnique.mockResolvedValue({ id: "p1", bookingId: "b1", paymentType: "FULL", status: "SUCCESS", gatewayPaymentId: "pay_1" });
  tx.packageBooking.updateMany.mockResolvedValue({ count: 1 });
  tx.packageBooking.findUnique.mockResolvedValue({ id: "b1", status: "CONFIRMED", totalAmountPaise: 10000 });
  tx.payment.aggregate.mockResolvedValue({ _sum: { amountPaise: 10000 } });
  tx.packageSchedule.updateMany.mockResolvedValue({ count: 1 });
  tx.packageBooking.update.mockResolvedValue({ id: "b1", status: "CONFIRMED" });
});
describe("money captured for a cancelled booking", () => {
  beforeEach(() => {
    tx.packageBooking.updateMany.mockResolvedValueOnce({ count: 0 });
    tx.packageBooking.findUnique.mockResolvedValue({ id: "b1", status: "CANCELLED", totalAmountPaise: 10000 });
    tx.payment.findMany.mockResolvedValue([{ id: "p1", amountPaise: 10000 }]);
  });

  it.each(["FULL", "BALANCE"])("keeps the %s payment and marks it for a full refund", async (paymentType) => {
    tx.payment.findUnique.mockResolvedValue({ id: "p1", bookingId: "b1", paymentType, status: "SUCCESS", gatewayPaymentId: "pay_1" });
    await expect(settle()).resolves.toMatchObject({ refundDue: true, booking: { status: "CANCELLED" } });
    expect(tx.payment.update).toHaveBeenCalledWith({ where: { id: "p1" }, data: { refundStatus: "PENDING", refundAmountPaise: 10000 } });
    expect(tx.packageBooking.updateMany).toHaveBeenLastCalledWith({ where: { id: "b1" }, data: { cancelNoticeDueAt: expect.any(Date) } });
    expect(tx.packageSchedule.updateMany).not.toHaveBeenCalled();
  });
});

describe("transactional payment settlement", () => {
  it("claims pending or failed payments and clears failure metadata", async () => {
    await settle();
    expect(tx.payment.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "p1", status: { in: ["PENDING", "FAILED"] } }, data: expect.objectContaining({ status: "SUCCESS", failedAt: null }) }));
    expect(tx.packageSchedule.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "s1", availableSeats: { gte: 2 } }, data: { availableSeats: { decrement: 2 } } }));
  });
  it("does not deduct seats again for a duplicate delivery", async () => {
    tx.payment.updateMany.mockResolvedValue({ count: 0 });
    await expect(settle()).resolves.toMatchObject({ alreadyProcessed: true });
    expect(tx.packageSchedule.updateMany).not.toHaveBeenCalled();
  });
  it("rejects another payment ID for an already settled order", async () => {
    tx.payment.updateMany.mockResolvedValue({ count: 0 });
    tx.payment.findUnique.mockResolvedValue({ status: "SUCCESS", gatewayPaymentId: "pay_other" });
    await expect(settle()).rejects.toThrow("PAYMENT_ID_MISMATCH");
  });
  it("rejects a second initial payment or cancelled booking before consuming seats", async () => {
    tx.packageBooking.updateMany.mockResolvedValue({ count: 0 });
    await expect(settle()).rejects.toThrow("BOOKING_NOT_PENDING");
    expect(tx.packageSchedule.updateMany).not.toHaveBeenCalled();
  });
  it("aborts settlement when there are insufficient seats", async () => {
    tx.packageSchedule.updateMany.mockResolvedValue({ count: 0 });
    await expect(settle()).rejects.toThrow("INSUFFICIENT_SEATS");
  });
  it("rejects a balance order that would overpay the booking", async () => {
    tx.payment.findUnique.mockResolvedValue({ id: "p1", paymentType: "BALANCE" });
    tx.payment.aggregate.mockResolvedValue({ _sum: { amountPaise: 15000 } });
    await expect(settle()).rejects.toThrow("PAYMENT_EXCEEDS_BALANCE");
  });
  it("balance payments do not consume seats", async () => {
    tx.payment.findUnique.mockResolvedValue({ id: "p1", paymentType: "BALANCE" });
    await settle();
    expect(tx.packageSchedule.updateMany).not.toHaveBeenCalled();
  });
});
