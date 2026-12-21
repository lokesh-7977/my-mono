// my-activities-checklist.md §3: cancelling a departure cancels its bookings and marks every payment for refund, together.
import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  packageSchedule: { updateMany: vi.fn(), findUnique: vi.fn() },
  packageBooking: { findMany: vi.fn(), updateMany: vi.fn(), count: vi.fn(), update: vi.fn() },
  payment: { findMany: vi.fn(), update: vi.fn(), updateMany: vi.fn(), findUnique: vi.fn() },
  departureCancellationRequest: { updateMany: vi.fn(), count: vi.fn(), create: vi.fn() },
}));
vi.mock("../utils/prisma.js", () => ({ prisma: { ...db, $transaction: (run: (tx: typeof db) => unknown) => run(db) } }));
const { cancelDeparture, createCancellationRequest } = await import("./departure-cancellation.repository.js");
const { claimRefund, saveRefundResult } = await import("./refund.repository.js");

beforeEach(() => {
  vi.resetAllMocks();
  db.packageSchedule.updateMany.mockResolvedValue({ count: 1 });
  db.packageBooking.findMany.mockResolvedValue([{ id: "paid", status: "CONFIRMED" }, { id: "unpaid", status: "PENDING" }]);
  db.payment.findMany.mockResolvedValue([{ id: "pay-deposit", amountPaise: 3000 }, { id: "pay-balance", amountPaise: 7000 }]);
});

describe("cancelDeparture", () => {
  it("cancels bookings, notifies only confirmed ones and refunds deposit and balance in full", async () => {
    const result = await cancelDeparture("s1", "Landslide");

    expect(result).toEqual({ cancelledBookings: 2, refundPaymentIds: ["pay-deposit", "pay-balance"] });
    const updates = db.packageBooking.updateMany.mock.calls.map(([call]) => call);
    expect(updates).toContainEqual(expect.objectContaining({
      where: { id: { in: ["paid", "unpaid"] } },
      data: expect.objectContaining({ status: "CANCELLED", cancellationReason: "Landslide" }),
    }));
    expect(updates).toContainEqual({ where: { id: { in: ["paid"] } }, data: { cancelNoticeDueAt: expect.any(Date) } });
    expect(db.payment.update).toHaveBeenCalledWith({ where: { id: "pay-deposit" }, data: { refundStatus: "PENDING", refundAmountPaise: 3000 } });
    expect(db.payment.update).toHaveBeenCalledWith({ where: { id: "pay-balance" }, data: { refundStatus: "PENDING", refundAmountPaise: 7000 } });
  });

  it("touches nothing when the departure started, finished or is already cancelled", async () => {
    db.packageSchedule.updateMany.mockResolvedValue({ count: 0 });
    expect(await cancelDeparture("s1", "Landslide")).toBeNull();
    expect(db.packageSchedule.updateMany.mock.calls[0]![0].where).toMatchObject({
      id: "s1", status: { notIn: ["CANCELLED", "COMPLETED"] }, startDate: { gt: expect.any(Date) },
    });
    expect(db.packageBooking.updateMany).not.toHaveBeenCalled();
    expect(db.payment.update).not.toHaveBeenCalled();
  });

  it("closes the open requests for the departure with the reviewer", async () => {
    await cancelDeparture("s1", "Landslide", { reviewerId: "admin", note: "Agreed" });
    expect(db.departureCancellationRequest.updateMany).toHaveBeenCalledWith({
      where: { scheduleId: "s1", status: "PENDING" },
      data: { status: "APPROVED", reviewedByUserId: "admin", reviewNote: "Agreed", reviewedAt: expect.any(Date) },
    });
  });
});

it("a departure has at most one open request", async () => {
  db.departureCancellationRequest.count.mockResolvedValue(1);
  await expect(createCancellationRequest("s1", "u1", "Landslide")).rejects.toMatchObject({ statusCode: 409 });
  expect(db.departureCancellationRequest.create).not.toHaveBeenCalled();
});

describe("refund claim", () => {
  it("takes a due refund once", async () => {
    db.payment.findUnique.mockResolvedValue({ id: "p1", refundStatus: "PENDING", gatewayPaymentId: "pay_1", refundAmountPaise: 3000 });
    db.payment.updateMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 });
    expect(await claimRefund("p1")).toMatchObject({ id: "p1", previousStatus: "PENDING" });
    expect(await claimRefund("p1")).toBeNull();
    expect(db.payment.updateMany.mock.calls[0]![0].where).toMatchObject({ id: "p1", status: "SUCCESS", refundStatus: "PENDING" });
  });

  it("a processed refund ends the payment as REFUNDED", async () => {
    await saveRefundResult("p1", "PROCESSED", "rfnd_1");
    expect(db.payment.update).toHaveBeenCalledWith({ where: { id: "p1" }, data: { refundStatus: "PROCESSED", gatewayRefundId: "rfnd_1", status: "REFUNDED", refundedAt: expect.any(Date) } });
    await saveRefundResult("p1", "FAILED", null);
    expect(db.payment.update).toHaveBeenLastCalledWith({ where: { id: "p1" }, data: { refundStatus: "FAILED", gatewayRefundId: null } });
  });
});
