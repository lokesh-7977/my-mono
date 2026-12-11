/**
 * Public trek cards: featured (admin-curated) and popular (most booked).
 * apps/docs/checklists/done/master-trek/featured-treks-checklist.md
 * apps/docs/checklists/done/master-trek/popular-treks-checklist.md
 */
import {
  findFeaturedTrekCardRows,
  findNewestTrekCardRows,
  findTrekCardRowsByIds,
  type TrekCardRow,
} from "../repositories/trek-card.repository.js";
import type { PopularTrekCard, TrekCard } from "../types/trek-card.js";
import { getBookingCounts, POPULAR_MIN_BOOKINGS } from "./booking-stats.service.js";

const FEET_PER_METRE = 3.28084;

export const scheduleDisplayPrice = (schedule: {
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
    durationHours: row.durationHours ?? null,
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

/**
 * Most booked treks: qualifying bookings in the lookback window, summed
 * across every vendor's packages for the trek. Treks below the minimum are
 * left out, so a new trek appears here only after it has real bookings
 * (Featured Treks is the place to surface new treks).
 */
export const getPopularTreksService = async (limit: number): Promise<PopularTrekCard[]> => {
  const { byTrek } = await getBookingCounts();

  const ranked = [...byTrek.entries()]
    .filter(([, count]) => count >= POPULAR_MIN_BOOKINGS)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit);

  if (!ranked.length) return [];

  const rows = await findTrekCardRowsByIds(ranked.map(([id]) => id));
  const rowById = new Map(rows.map((row) => [row.id, row]));

  return ranked.flatMap(([id, bookingCount]) => {
    const row = rowById.get(id);
    return row ? [{ ...toTrekCard(row), bookingCount }] : [];
  });
};
