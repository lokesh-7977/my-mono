/** Packages for one master trek (trek-packages-listing-checklist.md). */
import { prisma } from "../utils/prisma.js";

export const findActiveTrekById = async (masterTrekId: string) => {
  return prisma.masterTrek.findFirst({
    where: { id: masterTrekId, status: "ACTIVE" },
    select: { id: true },
  });
};

/** Published public packages with their open upcoming schedules and reviews. */
export const findTrekPackageRows = async (masterTrekId: string, now: Date = new Date()) => {
  return prisma.package.findMany({
    where: { masterTrekId, status: "PUBLISHED", visibility: "PUBLIC" },
    select: {
      id: true,
      title: true,
      galleryImages: true,
      durationDays: true,
      distanceKm: true,
      difficulty: true,
      createdAt: true,
      publishedAt: true,
      route: { select: { name: true } },
      tags: { select: { slug: true, label: true, kind: true, isActive: true } },
      masterTrek: { select: { coverImageUrl: true, maxAltitude: true, beginnerFriendly: true } },
      createdBy: { select: { id: true, name: true, avatarUrl: true } },
      schedules: {
        where: { status: "OPEN", startDate: { gt: now } },
        orderBy: { startDate: "asc" },
        select: {
          price: true,
          adultPrice: true,
          childPrice: true,
          currency: true,
          startDate: true,
          endDate: true,
          availableSeats: true,
        },
      },
      reviews: { select: { rating: true } },
    },
  });
};

export type TrekPackageRow = Awaited<ReturnType<typeof findTrekPackageRows>>[number];
