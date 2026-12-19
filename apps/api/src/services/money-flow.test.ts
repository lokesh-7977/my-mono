/** Booking and payment arithmetic runs in paise; responses are in rupees. */
import crypto from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

const orders = { create: vi.fn(), fetch: vi.fn() };
vi.mock("../lib/razorpay.service.js", () => ({ razorpay: { orders } }));
vi.mock("../utils/prisma.js", () => ({ prisma: {} }));
vi.mock("../repositories/booking.repository.js");
vi.mock("../repositories/payment.repository.js");
vi.mock("../repositories/team.repository.js");
vi.mock("../lib/email.service.js", () => ({ notifyStaff: vi.fn(), sendNotice: vi.fn() }));

const BookingRepo = await import("../repositories/booking.repository.js");
const PaymentRepo = await import("../repositories/payment.repository.js");
const { createBookingService, getBookingPaymentOptionsService, getBookingSummaryService } =
  await import("./booking.service.js");
const { createBalanceOrderService, createPaymentOrderService, handleRazorpayWebhookService } =
  await import("./payment.service.js");

const soon = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

const schedule = {
  package: { teamId: null, masterTrek: { difficulty: "EASY" } },
  id: "s1",
  status: "OPEN",
  startDate: soon,
  endDate: soon,
  bookingStartDate: null,
  bookingEndDate: null,
  availableSeats: 10,
  allowPartialPayment: true,
  depositType: "PERCENTAGE",
  depositValue: 25,
  balanceDueDaysBeforeStart: 7,
};

const booking = {
  id: "b1",
  userId: "u1",
  status: "PENDING",
  totalAmountPaise: 5997,
  currency: "INR",
  firstName: "A",
  lastName: "B",
  email: "a@b.c",
  phone: "1",
  address: "x",
  city: "x",
  state: "x",
  country: "x",
  pinCode: "1",
  schedule,
};

beforeEach(() => {
  vi.resetAllMocks();
  orders.create.mockResolvedValue({ id: "order_1" });
  vi.mocked(PaymentRepo.createPendingPayment).mockResolvedValue({ id: "pay1" } as never);
  vi.mocked(PaymentRepo.createBalancePayment).mockResolvedValue({ id: "pay2" } as never);
});

describe("bookings", () => {
  it("3 x 19.99 is exactly 5997 paise", async () => {
    vi.mocked(BookingRepo.findScheduleForBooking).mockResolvedValue({
      ...schedule,
      pricePaise: 1999,
      adultPricePaise: null,
      childPricePaise: null,
      currency: "INR",
      package: { status: "PUBLISHED", visibility: "PUBLIC" },
    } as never);

    await createBookingService("u1", { scheduleId: "s1", adultCount: 2, childCount: 1, guardianConfirmed: true } as never);

    expect(BookingRepo.createBooking).toHaveBeenCalledWith(
      expect.objectContaining({
        subtotalPaise: 5997,
        discountAmountPaise: 0,
        bookingFeePaise: 0,
        totalAmountPaise: 5997,
      }),
    );
  });

  it.each([
    ["ADULTS_ONLY", true, "This package is for adults only"],
    ["ADULTS_AND_CHILDREN", false, "Guardian confirmation is required"],
  ] as const)("rejects an ineligible child booking for %s", async (participants, guardianConfirmed, message) => {
    vi.mocked(BookingRepo.findScheduleForBooking).mockResolvedValue({
      ...schedule, package: { status: "PUBLISHED", visibility: "PUBLIC", participants },
    } as never);
    await expect(createBookingService("u1", { scheduleId: "s1", adultCount: 1, childCount: 1, guardianConfirmed })).rejects.toThrow(message);
    expect(BookingRepo.createBooking).not.toHaveBeenCalled();
  });

  it.each([
    ["ages that fit", [5, 12], null],
    ["no ages, as the website sends today", undefined, null],
    ["an age per child only", [5], "one age for each child"],
    ["a child above the maximum", [5, 13], "from 5 to 12"],
  ])("checks %s", async (_name, childAges, message) => {
    vi.mocked(BookingRepo.findScheduleForBooking).mockResolvedValue({
      ...schedule, pricePaise: 1999, package: { status: "PUBLISHED", visibility: "PUBLIC", participants: "ADULTS_AND_CHILDREN", minChildAge: 5, maxChildAge: 12 },
    } as never);
    const attempt = createBookingService("u1", { scheduleId: "s1", adultCount: 1, childCount: 2, guardianConfirmed: true, childAges });
    if (message) await expect(attempt).rejects.toMatchObject({ statusCode: 400, message: expect.stringContaining(message) });
    else await expect(attempt).resolves.not.toThrow();
  });

  it("offer a deposit and balance that add up to the total, in rupees", async () => {
    vi.mocked(BookingRepo.findBookingForPaymentOptions).mockResolvedValue(booking as never);
    const result = await getBookingPaymentOptionsService("u1", "b1");
    expect(result.totalAmount).toBe(59.97);
    expect(result.paymentOptions.deposit).toMatchObject({
      available: true,
      amount: 14.99,
      remainingAmount: 44.98,
    });
  });

  it("show as paid with nothing left once deposit and balance are in", async () => {
    vi.mocked(BookingRepo.findBookingSummaryById).mockResolvedValue({
      ...booking,
      schedule: { package: { teamId: null, masterTrek: { difficulty: "EASY" } }, ...schedule, package: { id: "p", title: "T", createdBy: { id: "v" } } },
      payments: [{ amountPaise: 4498 }, { amountPaise: 1499 }],
    } as never);
    const { paymentSummary } = await getBookingSummaryService("b1", "u1");
    expect(paymentSummary).toMatchObject({
      paymentStatus: "PAID",
      amountPaid: 59.97,
      remainingAmount: 0,
    });
  });
});

describe("a departure under cancellation review", () => {
  const underReview = { ...schedule, cancellationRequests: [{ id: "r1" }] };

  it("takes no booking, payment or balance", async () => {
    vi.mocked(BookingRepo.findScheduleForBooking).mockResolvedValue({ ...underReview, pricePaise: 1999, package: { status: "PUBLISHED", visibility: "PUBLIC" } } as never);
    vi.mocked(PaymentRepo.findBookingForPayment).mockResolvedValue({ ...booking, schedule: underReview } as never);
    vi.mocked(PaymentRepo.findBookingForBalancePayment).mockResolvedValue({ ...booking, status: "CONFIRMED", schedule: underReview, payments: [{ paymentType: "DEPOSIT", status: "SUCCESS", amountPaise: 1499 }] } as never);

    for (const attempt of [
      createBookingService("u1", { scheduleId: "s1", adultCount: 1, childCount: 0 }),
      createPaymentOrderService("u1", { bookingId: "b1", amountType: "FULL" } as never),
      createBalanceOrderService("u1", "b1"),
    ]) await expect(attempt).rejects.toMatchObject({ statusCode: 409 });
    expect(orders.create).not.toHaveBeenCalled();
  });
});

describe("a refunded booking", () => {
  const summary = async (payments: object[]) => {
    vi.mocked(BookingRepo.findBookingSummaryById).mockResolvedValue({
      ...booking, status: "CANCELLED", schedule: { ...schedule, package: { id: "p", title: "T", createdBy: { id: "v" } } }, payments,
    } as never);
    return (await getBookingSummaryService("b1", "u1")).paymentSummary;
  };

  it("shows what is coming back, and when all of it is back", async () => {
    const refundedAt = new Date();
    const balance = { amountPaise: 4498, refundAmountPaise: 4498, refundStatus: "FAILED" };
    const deposit = { amountPaise: 1499, refundAmountPaise: 1499, refundStatus: "PROCESSED", refundedAt };
    expect(await summary([balance, deposit])).toMatchObject({ amountPaid: 59.97, refund: { status: "IN_PROGRESS", amount: 59.97, refundedAt: null } });
    expect(await summary([deposit])).toMatchObject({ refund: { status: "REFUNDED", amount: 14.99, refundedAt } });
    expect(await summary([{ amountPaise: 1499 }])).toMatchObject({ refund: null });
  });
});

describe("payment orders", () => {
  it("send paise to Razorpay, store paise and answer in rupees", async () => {
    vi.mocked(PaymentRepo.findBookingForPayment).mockResolvedValue(booking as never);

    const result = await createPaymentOrderService("u1", {
      bookingId: "b1",
      amountType: "PARTIAL",
    } as never);

    expect(PaymentRepo.createPendingPayment).toHaveBeenCalledWith("b1", 1499, "INR", "DEPOSIT");
    expect(orders.create).toHaveBeenCalledWith(expect.objectContaining({ amount: 1499 }));
    expect(result.amount).toBe(14.99);
  });

  it("reuse a pending order of the same amount", async () => {
    vi.mocked(PaymentRepo.findBookingForPayment).mockResolvedValue(booking as never);
    vi.mocked(PaymentRepo.findPendingPayment).mockResolvedValue({
      id: "old",
      amountPaise: 5997,
      currency: "INR",
      gatewayOrderId: "order_0",
    } as never);

    const result = await createPaymentOrderService("u1", {
      bookingId: "b1",
      amountType: "FULL",
    } as never);

    expect(result).toMatchObject({ paymentId: "old", amount: 59.97, razorpayOrderId: "order_0" });
    expect(orders.create).not.toHaveBeenCalled();
  });

  it("keep the balance receipt within Razorpay's 40 characters", async () => {
    vi.mocked(PaymentRepo.findBookingForBalancePayment).mockResolvedValue({
      ...booking,
      id: crypto.randomUUID(),
      status: "CONFIRMED",
      balanceDueDate: null,
      payments: [{ paymentType: "DEPOSIT", status: "SUCCESS", amountPaise: 1499 }],
    } as never);

    await createBalanceOrderService("u1", "b1");

    expect(orders.create.mock.calls[0]![0].receipt.length).toBeLessThanOrEqual(40);
  });

  it("charge exactly what is left as the balance", async () => {
    vi.mocked(PaymentRepo.findBookingForBalancePayment).mockResolvedValue({
      ...booking,
      status: "CONFIRMED",
      balanceDueDate: null,
      payments: [{ paymentType: "DEPOSIT", status: "SUCCESS", amountPaise: 1499 }],
    } as never);

    const result = await createBalanceOrderService("u1", "b1");

    expect(orders.create).toHaveBeenCalledWith(expect.objectContaining({ amount: 4498 }));
    expect(PaymentRepo.createBalancePayment).toHaveBeenCalledWith(
      expect.objectContaining({ amountPaise: 4498 }),
    );
    expect(result).toMatchObject({
      amount: 44.98,
      amountInPaise: 4498,
      totalAmount: 59.97,
      amountPaid: 14.99,
      remainingAmount: 44.98,
    });
  });
});

describe("Razorpay webhook", () => {
  const send = (amount: number) => {
    vi.stubEnv("RAZORPAY_WEBHOOK_SECRET", "secret");
    vi.mocked(PaymentRepo.findPaymentByGatewayOrderId).mockResolvedValue({
      id: "pay1",
      status: "SUCCESS",
      gatewayOrderId: "order_1",
      amountPaise: 5997,
      currency: "INR",
      booking: { id: "b1", scheduleId: "s1", adultCount: 1, childCount: 0 },
    } as never);

    const body = JSON.stringify({
      event: "payment.failed",
      payload: { payment: { entity: { id: "rp1", order_id: "order_1", amount, currency: "INR", status: "failed" } } },
    });
    const signature = crypto.createHmac("sha256", "secret").update(body).digest("hex");
    return handleRazorpayWebhookService(body, signature);
  };

  it("accepts the stored amount", async () => {
    expect(await send(5997)).toMatchObject({ processed: true });
  });

  it("rejects any other amount", async () => {
    await expect(send(5996)).rejects.toMatchObject({ statusCode: 400 });
  });
});
