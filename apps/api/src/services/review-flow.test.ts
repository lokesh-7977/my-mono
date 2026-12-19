import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("../repositories/review.repository.js", () => ({
  createReview: vi.fn(), deleteReview: vi.fn(), findBookingForReview: vi.fn(), findReviewById: vi.fn(),
  findReviewsByPackageId: vi.fn(), findReviewsByTeamId: vi.fn(), findReviewsByVendorId: vi.fn(),
  findReviewSummaryByPackageId: vi.fn(), findReviewSummaryByTeamId: vi.fn(), findReviewSummaryByVendorId: vi.fn(), updateReview: vi.fn(),
}));
vi.mock("./media-ownership.service.js", () => ({ resolveImageField: vi.fn(async () => []) }));
const repo = await import("../repositories/review.repository.js");
const { createReviewService } = await import("./review.service.js");
const input = { bookingId: "b1", rating: 5, guideExpertise: 5, safetyProtocols: 5, logisticsAndCare: 5, sustainableImpact: 5, title: "Great trek", comment: "Well organised" };
const booking = { id: "b1", userId: "u1", status: "COMPLETED", review: null, schedule: { package: { id: "pkg1" } } };
beforeEach(() => { vi.resetAllMocks(); vi.mocked(repo.findBookingForReview).mockResolvedValue(booking as never); });
describe("review eligibility", () => {
  it("derives the package from the completed booking", async () => {
    await createReviewService("u1", input);
    expect(repo.createReview).toHaveBeenCalledWith(expect.objectContaining({ userId: "u1", bookingId: "b1", packageId: "pkg1" }));
  });
  it("rejects another traveller", async () => {
    await expect(createReviewService("other", input)).rejects.toMatchObject({ statusCode: 403 });
  });
  it.each(["PENDING", "CONFIRMED", "CANCELLED"])("rejects %s bookings", async (status) => {
    vi.mocked(repo.findBookingForReview).mockResolvedValue({ ...booking, status } as never);
    await expect(createReviewService("u1", input)).rejects.toMatchObject({ statusCode: 400 });
    expect(repo.createReview).not.toHaveBeenCalled();
  });
  it("returns conflict for concurrent duplicate submissions", async () => {
    vi.mocked(repo.createReview).mockRejectedValue({ code: "P2002" });
    await expect(createReviewService("u1", input)).rejects.toMatchObject({ statusCode: 409 });
  });
});
