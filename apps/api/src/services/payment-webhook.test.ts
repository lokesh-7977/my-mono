import { beforeEach, describe, expect, it, vi } from "vitest";
import crypto from "node:crypto";
vi.mock("../lib/razorpay.service.js", () => ({ razorpay: { orders: { create: vi.fn() } } }));
vi.mock("../repositories/payment.repository.js", () => ({
  completePaymentAndConfirmBooking: vi.fn(), createBalancePayment: vi.fn(), createPendingPayment: vi.fn(),
  findBookingForBalancePayment: vi.fn(), findBookingForPayment: vi.fn(), findPaymentByGatewayOrderId: vi.fn(),
  findPaymentForVerification: vi.fn(), findPendingPayment: vi.fn(), markPaymentFailed: vi.fn(),
  markPendingPaymentFailed: vi.fn(), updateBookingBalanceDueDate: vi.fn(), updatePaymentGatewayOrder: vi.fn(),
}));
vi.mock("./refund.service.js", () => ({ processRefund: vi.fn() }));
const { processRefund } = await import("./refund.service.js");
const repo = await import("../repositories/payment.repository.js");
const { handleRazorpayWebhookService, verifyPaymentService } = await import("./payment.service.js");
const payment = { id: "p1", amountPaise: 10000, amount: 100, currency: "INR", gatewayOrderId: "order_1", gatewayPaymentId: null,
  paymentType: "FULL", status: "PENDING", paidAt: null,
  booking: { id: "b1", userId: "u1", scheduleId: "s1", adultCount: 2, childCount: 1, status: "PENDING" } };
const entity = { id: "pay_1", order_id: "order_1", amount: 10000, currency: "INR", status: "captured" };
const send = (event: string, overrides = {}) => {
  const body = JSON.stringify({ event, payload: { payment: { entity: { ...entity, ...overrides } } } });
  return handleRazorpayWebhookService(body, crypto.createHmac("sha256", "webhook-secret").update(body).digest("hex"));
};
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("RAZORPAY_WEBHOOK_SECRET", "webhook-secret");
  vi.stubEnv("RAZORPAY_KEY_SECRET", "api-secret");
  vi.mocked(repo.findPaymentByGatewayOrderId).mockResolvedValue(payment as never);
  vi.mocked(repo.findPaymentForVerification).mockResolvedValue(payment as never);
  vi.mocked(repo.completePaymentAndConfirmBooking).mockResolvedValue({ alreadyProcessed: false } as never);
});
describe("Razorpay webhook settlement", () => {
  it("rejects invalid signatures without database access", async () => {
    await expect(handleRazorpayWebhookService("{}", "invalid")).rejects.toMatchObject({ statusCode: 400 });
    expect(repo.findPaymentByGatewayOrderId).not.toHaveBeenCalled();
  });
  it.each(["payment.captured", "order.paid"])("settles %s using stored booking participants", async (event) => {
    await expect(send(event)).resolves.toMatchObject({ processed: true });
    expect(repo.completePaymentAndConfirmBooking).toHaveBeenCalledWith("p1", "b1", "s1", 3, "pay_1");
  });
  it.each([{ amount: 10 }, { currency: "USD" }, { status: "authorized" }])("rejects mismatched captured data %j", async (overrides) => {
    await expect(send("payment.captured", overrides)).rejects.toMatchObject({ statusCode: 400 });
    expect(repo.completePaymentAndConfirmBooking).not.toHaveBeenCalled();
  });
  it("requests retry for an order that is not yet persisted", async () => {
    vi.mocked(repo.findPaymentByGatewayOrderId).mockResolvedValue(null);
    await expect(send("payment.captured")).rejects.toMatchObject({ statusCode: 503 });
  });
  it("does not downgrade successful payments on late failures", async () => {
    vi.mocked(repo.findPaymentByGatewayOrderId).mockResolvedValue({ ...payment, status: "SUCCESS" } as never);
    await send("payment.failed", { status: "failed" });
    expect(repo.markPendingPaymentFailed).not.toHaveBeenCalled();
  });
  it("accepts a capture after a failed attempt", async () => {
    vi.mocked(repo.findPaymentByGatewayOrderId).mockResolvedValue({ ...payment, status: "FAILED" } as never);
    await send("payment.captured");
    expect(repo.completePaymentAndConfirmBooking).toHaveBeenCalled();
  });
  it("refunds a capture that arrives after the departure was cancelled", async () => {
    vi.mocked(repo.completePaymentAndConfirmBooking).mockResolvedValue({ alreadyProcessed: false, refundDue: true } as never);
    await expect(send("payment.captured")).resolves.toMatchObject({ processed: true });
    expect(processRefund).toHaveBeenCalledWith("p1");
  });
  it("accepts a repeated delivery for a payment that was refunded since", async () => {
    vi.mocked(repo.findPaymentByGatewayOrderId).mockResolvedValue({ ...payment, status: "REFUNDED" } as never);
    await expect(send("order.paid")).resolves.toMatchObject({ processed: true, alreadyProcessed: true });
    expect(repo.completePaymentAndConfirmBooking).not.toHaveBeenCalled();
  });
  it("rejects signed malformed payloads", async () => {
    const body = 'null';
    await expect(handleRazorpayWebhookService(body, crypto.createHmac("sha256", "webhook-secret").update(body).digest("hex"))).rejects.toMatchObject({ statusCode: 400 });
  });
  it("checkout verification reports pending until a webhook settles", async () => {
    const signature = crypto.createHmac("sha256", "api-secret").update("order_1|pay_1").digest("hex");
    await expect(verifyPaymentService("u1", { paymentId: "p1", razorpayOrderId: "order_1", razorpayPaymentId: "pay_1", razorpaySignature: signature })).resolves.toMatchObject({ paymentStatus: "PENDING", bookingStatus: "PENDING", paidAt: null });
    expect(repo.completePaymentAndConfirmBooking).not.toHaveBeenCalled();
  });
});
