import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../repositories/review.repository.js", () => ({
  createReview: vi.fn(),
  deleteReview: vi.fn(async () => undefined),
  findBookingForReview: vi.fn(),
  findReviewById: vi.fn(async () => ({ id: "r1", userId: "author" })),
  findReviewsByPackageId: vi.fn(),
  findReviewsByTeamId: vi.fn(),
  findReviewsByVendorId: vi.fn(),
  findReviewSummaryByPackageId: vi.fn(),
  findReviewSummaryByTeamId: vi.fn(),
  findReviewSummaryByVendorId: vi.fn(),
  updateReview: vi.fn(),
}));

const ReviewRepo = await import("../repositories/review.repository.js");
const { deleteReviewService } = await import("./review.service.js");

beforeEach(() => {
  vi.mocked(ReviewRepo.deleteReview).mockClear();
});

describe("deleteReviewService access", () => {
  it("allows the author", async () => {
    await deleteReviewService("author", "USER", "r1");
    expect(ReviewRepo.deleteReview).toHaveBeenCalledWith("r1");
  });

  it("allows a platform admin", async () => {
    await deleteReviewService("admin", "ADMIN", "r1");
    expect(ReviewRepo.deleteReview).toHaveBeenCalledWith("r1");
  });

  it("rejects another user with 403", async () => {
    await expect(deleteReviewService("other", "USER", "r1")).rejects.toMatchObject({
      statusCode: 403,
    });
    expect(ReviewRepo.deleteReview).not.toHaveBeenCalled();
  });
});
