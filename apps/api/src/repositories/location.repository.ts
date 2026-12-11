import type { LocationSearch } from "../validators/location.validator.js";
import type { NearbyLocation } from "../types/location.js";
import { toGeoPoint } from "../utils/location-geo.js";
import { prisma } from "../utils/prisma.js";


const pickerFields = {
  id: true, name: true, slug: true, type: true, parentId: true,
  sourceCode: true, localBodyType: true, createdAt: true, updatedAt: true,
} as const;

export const findPickerParents = (ids: string[]) => prisma.location.findMany({
  where: { id: { in: ids } },
  select: { id: true, name: true, type: true, slug: true, parentId: true },
});

export const searchLocations = (query: LocationSearch, withinIds?: string[]) =>
  prisma.location.findMany({
    where: {
      ...(query.search && { name: { contains: query.search, mode: "insensitive" } }),
      ...(query.type && { type: { in: query.type } }),
      ...(query.parentId && { parentId: query.parentId }),
      ...(withinIds && { id: { in: withinIds } }),
      ...(query.cursor && { OR: [
        { name: { gt: query.cursor.key } },
        { name: query.cursor.key, id: { gt: query.cursor.id } },
      ] }),
    },
    orderBy: [{ name: "asc" }, { id: "asc" }],
    take: query.limit + 1,
    select: pickerFields,
  });

export const findLocationByIdRepo = async (
  locationId: string,
) => {
  return prisma.location.findUnique({
    where: {
      id: locationId,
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

/**
 * Locations within radiusKm of a point, closest first. Needs the 2dsphere
 * index from scripts/db-post-push.ts; MongoDB errors without it.
 */
export const findLocationsWithinRadius = async ({
  latitude,
  longitude,
  radiusKm,
  excludeIds,
  limit,
}: {
  latitude: number;
  longitude: number;
  radiusKm: number;
  excludeIds: string[];
  limit: number;
}): Promise<NearbyLocation[]> => {
  const rows = await prisma.location.aggregateRaw({
    pipeline: [
      {
        $geoNear: {
          near: toGeoPoint(latitude, longitude),
          key: "geoPoint",
          distanceField: "distanceMeters",
          maxDistance: radiusKm * 1000,
          spherical: true,
          query: { _id: { $nin: excludeIds } },
        },
      },
      { $limit: limit },
      {
        $lookup: {
          from: "Location",
          localField: "parentId",
          foreignField: "_id",
          as: "parent",
        },
      },
      {
        $project: {
          _id: 0,
          id: "$_id",
          name: 1,
          type: 1,
          slug: { $ifNull: ["$slug", null] },
          heroImageUrl: { $ifNull: ["$heroImageUrl", null] },
          parentName: { $ifNull: [{ $arrayElemAt: ["$parent.name", 0] }, null] },
        },
      },
    ],
  });

  return rows as unknown as NearbyLocation[];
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

/** Locations of one type whose name matches one of `names`, ignoring case. */
export const findLocationsByNames = (names: string[], type: "STATE") =>
  prisma.location.findMany({
    where: {
      type,
      OR: names.map((name) => ({ name: { equals: name, mode: "insensitive" as const } })),
    },
    select: { id: true, name: true, type: true },
  });
