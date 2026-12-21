// my-activities-checklist.md §3 and team-accounts-checklist.md §6: a cancelled departure refunds every payment once.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../utils/prisma.js", () => ({ prisma: {} }));
vi.mock("../lib/email.service.js", () => ({ notifyStaff: vi.fn(), sendNotice: vi.fn(), sendVendorOnboardingInvitationEmail: vi.fn() }));
vi.mock("../lib/razorpay.service.js", () => ({
  razorpay: { payments: { refund: vi.fn(), fetchMultipleRefund: vi.fn() } },
}));
vi.mock("../repositories/refund.repository.js");

const { razorpay } = await import("../lib/razorpay.service.js");
const Repo = await import("../repositories/refund.repository.js");
const Email = await import("../lib/email.service.js");
const { processRefund, processDueRefunds } = await import("./refund.service.js");

const due = { id: "p1", gatewayPaymentId: "pay_1", refundAmountPaise: 10000, previousStatus: "PENDING" };
const refund = (status: string, amount = 10000, id = "rfnd_1") => ({ id, status, amount });

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(Repo.claimRefund).mockResolvedValue(due as never);
  vi.mocked(razorpay.payments.fetchMultipleRefund).mockResolvedValue({ items: [] } as never);
  vi.mocked(razorpay.payments.refund).mockResolvedValue(refund("processed") as never);
});

describe("processRefund", () => {
  it("refunds the stored amount and marks the payment refunded", async () => {
    await processRefund("p1");
    expect(razorpay.payments.refund).toHaveBeenCalledWith("pay_1", expect.objectContaining({ amount: 10000 }));
    expect(Repo.saveRefundResult).toHaveBeenCalledWith("p1", "PROCESSED", "rfnd_1");
  });

  it("does nothing when another worker holds the refund", async () => {
    vi.mocked(Repo.claimRefund).mockResolvedValue(null);
    await processRefund("p1");
    expect(razorpay.payments.fetchMultipleRefund).not.toHaveBeenCalled();
    expect(razorpay.payments.refund).not.toHaveBeenCalled();
  });

  it("never refunds twice when an earlier attempt reached the gateway", async () => {
    vi.mocked(razorpay.payments.fetchMultipleRefund).mockResolvedValue({ items: [refund("processed")] } as never);
    await processRefund("p1");
    expect(razorpay.payments.refund).not.toHaveBeenCalled();
    expect(Repo.saveRefundResult).toHaveBeenCalledWith("p1", "PROCESSED", "rfnd_1");
  });

  it("refunds only the rest after a partial refund", async () => {
    vi.mocked(razorpay.payments.fetchMultipleRefund).mockResolvedValue({ items: [refund("processed", 4000, "rfnd_0"), refund("failed", 6000, "rfnd_x")] } as never);
    vi.mocked(razorpay.payments.refund).mockResolvedValue(refund("processed", 6000, "rfnd_2") as never);
    await processRefund("p1");
    expect(razorpay.payments.refund).toHaveBeenCalledWith("pay_1", expect.objectContaining({ amount: 6000 }));
    expect(Repo.saveRefundResult).toHaveBeenCalledWith("p1", "PROCESSED", "rfnd_2");
  });

  it("keeps a pending refund in progress, to be checked again", async () => {
    vi.mocked(razorpay.payments.refund).mockResolvedValue(refund("pending") as never);
    await processRefund("p1");
    expect(Repo.saveRefundResult).toHaveBeenCalledWith("p1", "PROCESSING", "rfnd_1");
  });

  it("marks a gateway error as failed and tells staff the first time only", async () => {
    vi.mocked(razorpay.payments.refund).mockRejectedValue(new Error("insufficient balance"));
    await processRefund("p1");
    expect(Repo.saveRefundResult).toHaveBeenCalledWith("p1", "FAILED", null);
    expect(Email.notifyStaff).toHaveBeenCalledOnce();

    vi.mocked(Repo.claimRefund).mockResolvedValue({ ...due, previousStatus: "FAILED" } as never);
    await processRefund("p1");
    expect(Email.notifyStaff).toHaveBeenCalledOnce();
  });

  it("fails without calling the gateway when the payment has no gateway id", async () => {
    vi.mocked(Repo.claimRefund).mockResolvedValue({ ...due, gatewayPaymentId: null } as never);
    await processRefund("p1");
    expect(razorpay.payments.refund).not.toHaveBeenCalled();
    expect(Repo.saveRefundResult).toHaveBeenCalledWith("p1", "FAILED", null);
  });
});

it("one broken refund does not stop the others", async () => {
  vi.mocked(Repo.findDueRefunds).mockResolvedValue(["p1", "p2"]);
  vi.mocked(Repo.claimRefund).mockRejectedValueOnce(new Error("database blip"));
  await processDueRefunds();
  expect(Repo.claimRefund).toHaveBeenCalledTimes(2);
  expect(razorpay.payments.refund).toHaveBeenCalledOnce();
});
