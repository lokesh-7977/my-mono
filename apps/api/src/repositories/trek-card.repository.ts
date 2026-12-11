/**
 * Trek card rows for public trek lists (featured, popular).
 * Only ACTIVE treks; prices from OPEN future schedules of published public
 * packages; ratings from those packages' reviews.
 */
import { prisma } from "../utils/prisma.js";

const trekCardSelect = (now: Date) =>
  ({
    id: true,
    slug: true,
    name: true,
    coverImageUrl: true,
    difficulty: true,
    durationDays: true,
    durationHours: true,
    distanceKm: true,
    maxAltitude: true,
    isFeatured: true,
    featuredRank: true,
    featuredUpdatedAt: true,
    createdAt: true,
    location: { select: { name: true } },
    packages: {
      where: { status: "PUBLISHED", visibility: "PUBLIC" },
      select: {
        schedules: {
          where: { status: "OPEN", startDate: { gt: now } },
          select: { price: true, adultPrice: true, childPrice: true, currency: true },
        },
        reviews: { select: { rating: true } },
      },
    },
  }) as const;

export const findFeaturedTrekCardRows = async () => {
  return prisma.masterTrek.findMany({
    where: { status: "ACTIVE", isFeatured: true },
    select: trekCardSelect(new Date()),
  });
};

export const findNewestTrekCardRows = async (
  excludeIds: string[],
  limit: number,
) => {
  return prisma.masterTrek.findMany({
    where: { status: "ACTIVE", id: { notIn: excludeIds } },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: trekCardSelect(new Date()),
  });
};

export const findTrekCardRowsByIds = async (ids: string[]) => {
  return prisma.masterTrek.findMany({
    where: { status: "ACTIVE", id: { in: ids } },
    select: trekCardSelect(new Date()),
  });
};

/** Cards for every active trek registered to one of these locations (location page). */
export const findTrekCardRowsByLocationIds = async (locationIds: string[]) => {
  return prisma.masterTrek.findMany({
    where: { status: "ACTIVE", locationId: { in: locationIds } },
    select: { ...trekCardSelect(new Date()), locationId: true },
  });
};

export type TrekCardRow =Awaited<ReturnType<typeof findFeaturedTrekCardRows>>[number];
