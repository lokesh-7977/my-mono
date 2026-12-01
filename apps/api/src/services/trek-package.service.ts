/**
 * Package list for one trek, with filters and sort.
 * apps/docs/checklists/master-trek/trek-packages-listing-checklist.md
 *
 * Lists are small (a handful of vendors per trek), so filtering and sorting
 * happen in memory after one query.
 */
import {
  findActiveTrekById,
  findTrekPackageRows,
  type TrekPackageRow,
} from "../repositories/trek-package.repository.js";
import type { TrekPackageCard, TrekPackageList, TrekPackagesQuery } from "../types/trek-package.js";
import { CustomError } from "../utils/custom-error.js";
import { getBookingCounts } from "./booking-stats.service.js";
import { scheduleDisplayPrice } from "./trek-card.service.js";

const FEET_PER_METRE = 3.28084;

const toCard = (row: TrekPackageRow, bookingCount: number): TrekPackageCard => {
  let startingPrice: number | null = null;
  let currency: string | null = null;

  for (const schedule of row.schedules) {
    const price = scheduleDisplayPrice(schedule);
    if (price !== null && (startingPrice === null || price < startingPrice)) {
      startingPrice = price;
      currency = schedule.currency;
    }
  }

  const reviewCount = row.reviews.length;
  const ratingSum = row.reviews.reduce((sum, review) => sum + review.rating, 0);
  const maxAltitude = row.masterTrek?.maxAltitude ?? null;

  return {
    id: row.id,
    title: row.title,
    image: row.galleryImages.find(Boolean) ?? row.masterTrek?.coverImageUrl ?? null,
    difficulty: row.difficulty ?? null,
    durationDays: row.durationDays ?? null,
    distanceKm: row.distanceKm ?? null,
    maxAltitudeFt: maxAltitude !== null ? Math.round(maxAltitude * FEET_PER_METRE) : null,
    startingPrice,
    currency,
    rating: reviewCount ? Math.round((ratingSum / reviewCount) * 10) / 10 : null,
    reviewCount,
    bookingCount,
    nextDepartureDate: row.schedules[0]?.startDate ?? null,
    guide: {
      id: row.createdBy.id,
      name: row.createdBy.name ?? null,
      avatarUrl: row.createdBy.avatarUrl ?? null,
    },
  };
};

/** Missing values always sort last, whatever the direction. */
const compareNullable = (a: number | null, b: number | null, direction: 1 | -1) => {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return (a - b) * direction;
};

type Sortable = { card: TrekPackageCard; createdAt: Date };

const newestFirst = (a: Sortable, b: Sortable) => b.createdAt.getTime() - a.createdAt.getTime();

const SORTERS: Record<TrekPackagesQuery["sort"], (a: Sortable, b: Sortable) => number> = {
  bookings_desc: (a, b) => b.card.bookingCount - a.card.bookingCount || newestFirst(a, b),
  price_asc: (a, b) => compareNullable(a.card.startingPrice, b.card.startingPrice, 1) || newestFirst(a, b),
  price_desc: (a, b) => compareNullable(a.card.startingPrice, b.card.startingPrice, -1) || newestFirst(a, b),
  rating_desc: (a, b) =>
    compareNullable(a.card.rating, b.card.rating, -1) ||
    b.card.reviewCount - a.card.reviewCount ||
    newestFirst(a, b),
  newest: newestFirst,
};

const departsInWindow = (row: TrekPackageRow, from?: Date, to?: Date) =>
  row.schedules.some(
    (schedule) =>
      (!from || schedule.startDate >= from) && (!to || schedule.startDate <= to),
  );

export const listTrekPackagesService = async (
  masterTrekId: string,
  query: TrekPackagesQuery,
): Promise<TrekPackageList> => {
  const trek = await findActiveTrekById(masterTrekId);

  if (!trek) {
    throw new CustomError("Trek not found", 404);
  }

  const [rows, { byPackage }] = await Promise.all([
    findTrekPackageRows(masterTrekId),
    getBookingCounts(),
  ]);

  const items: Sortable[] = rows
    .filter((row) => !query.difficulty || row.difficulty === query.difficulty)
    .filter((row) => !(query.startDate || query.endDate) || departsInWindow(row, query.startDate, query.endDate))
    .map((row) => ({ card: toCard(row, byPackage.get(row.id) ?? 0), createdAt: new Date(row.createdAt) }))
    .filter(({ card }) => {
      const price = card.startingPrice;
      const days = card.durationDays;

      if (query.minPrice !== undefined && (price === null || price < query.minPrice)) return false;
      if (query.maxPrice !== undefined && (price === null || price > query.maxPrice)) return false;
      if (query.minDuration !== undefined && (days === null || days < query.minDuration)) return false;
      if (query.maxDuration !== undefined && (days === null || days > query.maxDuration)) return false;
      if (query.minRating !== undefined && (card.rating === null || card.rating < query.minRating)) return false;
      return true;
    })
    .sort(SORTERS[query.sort]);

  const start = (query.page - 1) * query.limit;
  const packages = items.slice(start, start + query.limit).map((item) => item.card);

  return {
    packages,
    total: items.length,
    page: query.page,
    limit: query.limit,
    hasNextPage: start + query.limit < items.length,
  };
};
