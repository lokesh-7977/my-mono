import type { Prisma } from "@mono/database";
import { prisma } from "../utils/prisma.js";

export const findActiveTrekById = async (masterTrekId: string) => {
  return prisma.masterTrek.findFirst({
    where: { OR: [{ id: masterTrekId }, { slug: masterTrekId }], status: "ACTIVE" },
    select: { id: true },
  });
};

/** Published public packages with their open upcoming schedules and reviews. */
export const publicPackageWhere = { status: "PUBLISHED", visibility: "PUBLIC" } as const;

export const findTrekPackageRows = async (filters: Prisma.PackageWhereInput = {}, now = new Date()) => {
  return prisma.package.findMany({
    where: { ...filters, ...publicPackageWhere },
    select: {
      id: true,
      teamId: true,
      ecoRating: true,
      title: true,
      galleryImages: true,
      durationDays: true,
      durationHours: true,
      itineraryType: true,
      participants: true,
      distanceKm: true,
      difficulty: true,
      createdAt: true,
      publishedAt: true,
      route: { select: { name: true } },
      tags: { select: { slug: true, label: true, kind: true, isActive: true } },
      masterTrek: { select: { name: true, slug: true, coverImageUrl: true, maxAltitude: true, beginnerFriendly: true, difficulty: true } },
      location: { select: { id: true, name: true, type: true, parentId: true, slug: true } },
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
