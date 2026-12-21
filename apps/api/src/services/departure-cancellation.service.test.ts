// my-activities-checklist.md §3: the vendor asks, staff decide, trekkers are refunded and told.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../utils/prisma.js", () => ({ prisma: {} }));
vi.mock("../lib/email.service.js", () => ({ notifyStaff: vi.fn(), sendNotice: vi.fn(), sendVendorOnboardingInvitationEmail: vi.fn() }));
vi.mock("./refund.service.js", () => ({ processRefund: vi.fn() }));
vi.mock("./package-access.service.js");
vi.mock("./team-recovery.service.js", () => ({ findUnrecoveredDepartures: vi.fn() }));
vi.mock("../repositories/departure-cancellation.repository.js");

const Repo = await import("../repositories/departure-cancellation.repository.js");
const Email = await import("../lib/email.service.js");
const { processRefund } = await import("./refund.service.js");
const { findUnrecoveredDepartures } = await import("./team-recovery.service.js");
const { assertCanEditPackage } = await import("./package-access.service.js");
const { CustomError } = await import("../utils/custom-error.js");
const Service = await import("./departure-cancellation.service.js");

const future = new Date(Date.now() + 20 * 86_400_000);
const departure = {
  id: "s1", packageId: "p1", status: "OPEN", startDate: future, title: "Triund", activeBookings: 2,
  package: { createdByUserId: "u1", teamId: null }, ownerEmail: "guide@example.com",
};
const request = { id: "r1", scheduleId: "s1", status: "PENDING", reason: "Landslide on the trail", requestedBy: { email: "guide@example.com" } };

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(Repo.findDepartureForCancellation).mockResolvedValue(departure as never);
  vi.mocked(Repo.findCancellationRequest).mockResolvedValue(request as never);
  vi.mocked(Repo.createCancellationRequest).mockResolvedValue(request as never);
  vi.mocked(Repo.cancelDeparture).mockResolvedValue({ cancelledBookings: 2, refundPaymentIds: ["a", "b"] });
  vi.mocked(Repo.findDueCancelNotices).mockResolvedValue([]);
  vi.mocked(Repo.claimCancelNotice).mockResolvedValue(true);
});

const ask = () => Service.requestDepartureCancellationService("u1", "p1", "s1", { reason: "Landslide on the trail" });

describe("vendor request", () => {
  it("is stored and sent to staff; nothing is cancelled yet", async () => {
    await expect(ask()).resolves.toMatchObject({ id: "r1", status: "PENDING" });
    expect(Email.notifyStaff).toHaveBeenCalledOnce();
    expect(Repo.cancelDeparture).not.toHaveBeenCalled();
  });

  it("is limited to editors of the package", async () => {
    vi.mocked(assertCanEditPackage).mockRejectedValue(new CustomError("no", 403));
    await expect(ask()).rejects.toMatchObject({ statusCode: 403 });
  });

  it.each([
    ["another package's departure", { packageId: "other" }, 404],
    ["a started departure", { startDate: new Date(Date.now() - 1000) }, 409],
    ["a cancelled departure", { status: "CANCELLED" }, 409],
    ["a departure nobody booked", { activeBookings: 0 }, 409],
  ])("refuses %s", async (_name, change, statusCode) => {
    vi.mocked(Repo.findDepartureForCancellation).mockResolvedValue({ ...departure, ...change } as never);
    await expect(ask()).rejects.toMatchObject({ statusCode });
    expect(Repo.createCancellationRequest).not.toHaveBeenCalled();
  });

  it("survives a failing email", async () => {
    vi.mocked(Email.notifyStaff).mockRejectedValue(new Error("mail down"));
    await expect(ask()).resolves.toMatchObject({ id: "r1" });
  });
});

describe("staff decision", () => {
  it("approval cancels with the vendor's reason and refunds every payment", async () => {
    await expect(Service.approveCancellationRequestService("admin", "r1", { note: "Agreed" }))
      .resolves.toEqual({ requestId: "r1", scheduleId: "s1", cancelledBookings: 2, refunds: 2 });
    expect(Repo.cancelDeparture).toHaveBeenCalledWith("s1", "Landslide on the trail", { reviewerId: "admin", note: "Agreed" });
    await vi.waitFor(() => expect(vi.mocked(processRefund).mock.calls.map(([id]) => id)).toEqual(["a", "b"]));
  });

  it("rejection leaves the departure as it was and tells the vendor why", async () => {
    vi.mocked(Repo.rejectCancellationRequest).mockResolvedValue(true);
    await Service.rejectCancellationRequestService("admin", "r1", { note: "Trail is open again" });
    expect(Repo.cancelDeparture).not.toHaveBeenCalled();
    expect(Email.sendNotice).toHaveBeenCalledWith("guide@example.com", expect.any(String), expect.arrayContaining([expect.stringContaining("Trail is open again")]));
  });

  it("409s when the request was already decided or the departure has started", async () => {
    vi.mocked(Repo.findCancellationRequest).mockResolvedValue({ ...request, status: "REJECTED" } as never);
    await expect(Service.approveCancellationRequestService("admin", "r1", {})).rejects.toMatchObject({ statusCode: 409 });
    vi.mocked(Repo.findCancellationRequest).mockResolvedValue(request as never);
    vi.mocked(Repo.cancelDeparture).mockResolvedValue(null);
    await expect(Service.approveCancellationRequestService("admin", "r1", {})).rejects.toMatchObject({ statusCode: 409 });
    expect(processRefund).not.toHaveBeenCalled();
  });
});

describe("cancel notices", () => {
  const notice = { id: "b1", email: "trekker@example.com", firstName: "Asha", title: "Triund", startDate: future, reason: "Landslide", refundAmount: 100, currency: "INR", dueAt: new Date() };

  it("tells each trekker the reason and the refund, then clears the notice", async () => {
    vi.mocked(Repo.findDueCancelNotices).mockResolvedValue([notice]);
    await Service.sendDueCancelNotices();
    const [to, , lines] = vi.mocked(Email.sendNotice).mock.calls[0]!;
    expect(to).toBe("trekker@example.com");
    expect(lines.join(" ")).toMatch(/Landslide.*INR 100/);
    expect(Repo.clearCancelNotice).toHaveBeenCalledWith("b1");
  });

  it("keeps the notice for a retry when the email fails", async () => {
    vi.mocked(Repo.findDueCancelNotices).mockResolvedValue([notice]);
    vi.mocked(Email.sendNotice).mockRejectedValue(new Error("mail down"));
    await Service.sendDueCancelNotices();
    expect(Repo.clearCancelNotice).not.toHaveBeenCalled();
  });

  it("skips a notice another worker took", async () => {
    vi.mocked(Repo.findDueCancelNotices).mockResolvedValue([notice]);
    vi.mocked(Repo.claimCancelNotice).mockResolvedValue(false);
    await Service.sendDueCancelNotices();
    expect(Email.sendNotice).not.toHaveBeenCalled();
  });
});

describe("teams that found no guide in time", () => {
  beforeEach(() => vi.mocked(findUnrecoveredDepartures).mockResolvedValue([
    { id: "s1", title: "Summit", startDate: future, teamName: "Summit Co", ownerEmail: "owner@example.com" },
    { id: "s2", title: "Summit", startDate: future, teamName: "Summit Co", ownerEmail: "owner@example.com" },
  ] as never));

  it("cancels with a full refund and tells the owner and staff", async () => {
    vi.mocked(Repo.cancelDeparture).mockRejectedValueOnce(new Error("conflict"));
    await Service.cancelUnrecoveredDepartures();
    expect(Repo.cancelDeparture).toHaveBeenLastCalledWith("s2", expect.stringContaining("qualified"));
    expect(processRefund).toHaveBeenCalledTimes(2);
    expect(Email.sendNotice).toHaveBeenCalledWith("owner@example.com", expect.any(String), expect.any(Array));
    expect(Email.notifyStaff).toHaveBeenCalledOnce();
  });

  it("does nothing for a departure that was cancelled meanwhile", async () => {
    vi.mocked(Repo.cancelDeparture).mockResolvedValue(null);
    await Service.cancelUnrecoveredDepartures();
    expect(processRefund).not.toHaveBeenCalled();
    expect(Email.sendNotice).not.toHaveBeenCalled();
  });
});
