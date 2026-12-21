import { createReview, deleteReview, findBookingForReview, findReviewById, findReviewsByPackageId, findReviewsByTeamId, findReviewsByVendorId, findReviewSummaryByPackageId, findReviewSummaryByTeamId, findReviewSummaryByVendorId, updateReview } from "../repositories/review.repository.js";
import type { CreateReviewInput, CreateReviewResponse, GetReviewsResponse, ReviewListItem, ReviewPaginationQuery, ReviewSummary, UpdateReviewInput, UpdateReviewResponse } from "../types/review.js";
import { CustomError } from "../utils/custom-error.js";
import { resolveImageField } from "./media-ownership.service.js";
import type { UserRole } from "@mono/database";



export const createReviewService = async (
  userId: string,
  input: CreateReviewInput,
): Promise<CreateReviewResponse> => {
  const booking =
    await findBookingForReview(
      input.bookingId,
    );

  if (!booking) {
    throw new CustomError(
      "Booking not found",
      404,
    );
  }

  if (booking.userId !== userId) {
    throw new CustomError(
      "You did not participate in this booking",
      403,
    );
  }

  if (booking.status !== "COMPLETED") {
    throw new CustomError(
      "You can review only after completing the trek",
      400,
    );
  }

  if (booking.review) {
    throw new CustomError(
      "Review already submitted for this booking",
      409,
    );
  }

  const packageId =
    booking.schedule.package.id;

  // Media ids (or URLs during the transition) of the caller's own uploads
  // (admin-access-checklist.md §8).
  const imageUrls = await resolveImageField(
    userId,
    { urls: input.imageUrls, mediaIds: input.imageMediaIds },
    "REVIEW_IMAGE",
  ) ?? [];

  try {
    return await createReview({
    userId,
    packageId,
    bookingId: booking.id,

    rating: input.rating,
    guideExpertise: input.guideExpertise,
    safetyProtocols: input.safetyProtocols,
    logisticsAndCare: input.logisticsAndCare,
    sustainableImpact:
      input.sustainableImpact,

    title: input.title,
    comment: input.comment,
    imageUrls,
    });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      throw new CustomError("Review already submitted for this booking", 409);
    }
    throw error;
  }
};


export const updateReviewService = async (
  userId: string,
  reviewId: string,
  input: UpdateReviewInput,
): Promise<UpdateReviewResponse> => {
  const review =
    await findReviewById(reviewId);

  if (!review) {
    throw new CustomError(
      "Review not found",
      404,
    );
  }

  if (review.userId !== userId) {
    throw new CustomError(
      "You are not allowed to update this review",
      403,
    );
  }

  const { imageMediaIds, ...fields } = input;
  const imageUrls = await resolveImageField(
    userId,
    { urls: input.imageUrls, mediaIds: imageMediaIds },
    "REVIEW_IMAGE",
    review.imageUrls,
  );

  return updateReview(
    reviewId,
    { ...fields, ...(imageUrls !== undefined && { imageUrls }) },
  );
};

export const deleteReviewService = async (
  userId: string,
  role: UserRole,
  reviewId: string,
): Promise<void> => {
  const review =
    await findReviewById(reviewId);

  if (!review) {
    throw new CustomError(
      "Review not found",
      404,
    );
  }

  if (review.userId !== userId && role !== "ADMIN") {
    throw new CustomError(
      "You are not allowed to delete this review",
      403,
    );
  }

  await deleteReview(reviewId);
};

type FindReviewsFunction = (
  limit: number,
  page: number,
  rating?: number,
) => Promise<ReviewListItem[]>;

type FindSummaryFunction =
  () => Promise<ReviewSummary>;


const buildReviewsResponse = async (
  query: ReviewPaginationQuery,
  findReviews: FindReviewsFunction,
  findSummary: FindSummaryFunction,
): Promise<GetReviewsResponse> => {
  const reviews = await findReviews(
    query.limit,
    query.page,
    query.rating,
  );

  const summary = await findSummary();

  const hasNextPage =
    reviews.length > query.limit;

  const items = hasNextPage
    ? reviews.slice(0, query.limit)
    : reviews;

  const nextCursor = hasNextPage ? items[items.length - 1]!.id : null;

  return {
    summary,
    reviews: items,
    nextCursor,
    hasNextPage,
  };
};

export const getPackageReviewsService = async (
  packageId: string,
  query: ReviewPaginationQuery,
): Promise<GetReviewsResponse> => {
  return buildReviewsResponse(
    query,

    (limit, page, rating) =>
      findReviewsByPackageId(
        packageId,
        limit,
        page,
        rating,
        query.cursor,
        query.search,
      ),

    () =>
      findReviewSummaryByPackageId(
        packageId,
      ),
  );
};


export const getVendorReviewsService = async (
  vendorId: string,
  query: ReviewPaginationQuery,
): Promise<GetReviewsResponse> => {
  return buildReviewsResponse(
    query,

    (limit, page, rating) =>
      findReviewsByVendorId(
        vendorId,
        limit,
        page,
        rating,
        query.cursor,
        query.search,
      ),

    () =>
      findReviewSummaryByVendorId(
        vendorId,
      ),
  );
};


export const getTeamReviewsService = async (
  teamId: string,
  query: ReviewPaginationQuery,
): Promise<GetReviewsResponse> => {
  return buildReviewsResponse(
    query,

    (limit, page, rating) =>
      findReviewsByTeamId(
        teamId,
        limit,
        page,
        rating,
        query.cursor,
        query.search,
      ),

    () =>
      findReviewSummaryByTeamId(
        teamId,
      ),
  );
};
