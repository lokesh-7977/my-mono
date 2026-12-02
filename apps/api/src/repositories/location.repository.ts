import { prisma } from "../utils/prisma.js";


export const searchLocations = async (
  search: string,
  limit: number = 10,
) => {
  return prisma.location.findMany({
    where: {
      name: {
        contains: search,
        mode: "insensitive",
      },
    },
    take: limit,
    orderBy: {
      name: "asc",
    },
  });
};


export const findLocationByIdRepo = async (
  locationId: string,
) => {
  return prisma.location.findUnique({
    where: {
      id: locationId,
    },
  });
};


export const getLocationChildren = async (
  locationId: string,
) => {
  return prisma.location.findMany({
    where: {
      parentId: locationId,
    },

    orderBy: {
      name: "asc",
    },

    select: {
      id: true,
      name: true,
      type: true,
      sourceCode: true,
      localBodyType: true,
      parentId: true,
      createdAt: true,
      updatedAt: true,
    },
  });
};

// --- Location pages (apps/docs/checklists/location) -------------------------

const locationCardSelect = {
  id: true,
  name: true,
  type: true,
  parentId: true,
  slug: true,
  tagline: true,
  heroImageUrl: true,
  overview: true,
  backdropTitle: true,
  backdrop: true,
  highlights: true,
  generalInfo: true,
  latitude: true,
  longitude: true,
} as const;

export const findLocationBySlug = async (slug: string) => {
  return prisma.location.findUnique({
    where: { slug },
  });
};

export const findLocationsByParentId = async (
  parentId: string,
  take: number = 300,
) => {
  return prisma.location.findMany({
    where: { parentId },
    orderBy: { name: "asc" },
    take,
    select: locationCardSelect,
  });
};

export const findActiveTreksByLocationIds = async (
  locationIds: string[],
  limit: number,
) => {
  return prisma.masterTrek.findMany({
    where: {
      locationId: { in: locationIds },
      status: "ACTIVE",
    },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: {
      id: true,
      name: true,
      slug: true,
      coverImageUrl: true,
      difficulty: true,
      durationDays: true,
      location: { select: { name: true } },
    },
  });
};

export const updateLocationContent = async (
  locationId: string,
  data: Record<string, unknown>,
) => {
  return prisma.location.update({
    where: { id: locationId },
    data,
  });
};
