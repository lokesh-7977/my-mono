/**
 * Public trek cards: featured (admin-curated) and popular (most booked).
 * apps/docs/checklists/master-trek/featured-treks-checklist.md
 * apps/docs/checklists/master-trek/popular-treks-checklist.md
 */
import {
  findFeaturedTrekCardRows,
  findNewestTrekCardRows,
  type TrekCardRow,
} from "../repositories/trek-card.repository.js";
import type { TrekCard } from "../types/trek-card.js";

const FEET_PER_METRE = 3.28084;

const scheduleDisplayPrice = (schedule: {
  price: number | null;
  adultPrice: number | null;
  childPrice: number | null;
}): number | null => {
  if (schedule.price !== null) return schedule.price;
  if (schedule.adultPrice !== null && schedule.childPrice !== null) {
    return Math.min(schedule.adultPrice, schedule.childPrice);
  }
  return schedule.adultPrice ?? schedule.childPrice ?? null;
};

export const toTrekCard = (row: TrekCardRow): TrekCard => {
  let startingPrice: number | null = null;
  let currency: string | null = null;
  let ratingSum = 0;
  let reviewCount = 0;

  for (const pkg of row.packages) {
    for (const schedule of pkg.schedules) {
      const price = scheduleDisplayPrice(schedule);
      if (price !== null && (startingPrice === null || price < startingPrice)) {
        startingPrice = price;
        currency = schedule.currency;
      }
    }
    for (const review of pkg.reviews) {
      ratingSum += review.rating;
      reviewCount += 1;
    }
  }

  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    coverImageUrl: row.coverImageUrl ?? null,
    locationName: row.location?.name ?? null,
    difficulty: row.difficulty,
    durationDays: row.durationDays,
    distanceKm: row.distanceKm ?? null,
    maxAltitude: row.maxAltitude ?? null,
    maxAltitudeFt: row.maxAltitude != null ? Math.round(row.maxAltitude * FEET_PER_METRE) : null,
    startingPrice,
    currency,
    rating: reviewCount ? Math.round((ratingSum / reviewCount) * 10) / 10 : null,
    reviewCount,
    isFeatured: row.isFeatured,
  };
};

const time = (date: Date | null | undefined) => (date ? new Date(date).getTime() : 0);

/** Ranked first (rank ascending), then most recently featured, then newest. */
const byFeaturedOrder = (a: TrekCardRow, b: TrekCardRow) => {
  const ra = a.featuredRank ?? Number.POSITIVE_INFINITY;
  const rb = b.featuredRank ?? Number.POSITIVE_INFINITY;
  if (ra !== rb) return ra - rb;
  return (
    time(b.featuredUpdatedAt) - time(a.featuredUpdatedAt) ||
    time(b.createdAt) - time(a.createdAt)
  );
};

/**
 * One curated set for both the homepage and the trek page. When fewer treks
 * are featured than requested, the newest active treks fill the rest.
 */
export const getFeaturedTreksService = async (limit: number): Promise<TrekCard[]> => {
  const featured = (await findFeaturedTrekCardRows()).sort(byFeaturedOrder).slice(0, limit);

  const padding =
    featured.length < limit
      ? await findNewestTrekCardRows(
          featured.map((row) => row.id),
          limit - featured.length,
        )
      : [];

  return [...featured, ...padding].map(toTrekCard);
};
