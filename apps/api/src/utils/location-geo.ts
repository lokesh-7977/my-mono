/**
 * Location.geoPoint: the GeoJSON copy of latitude/longitude that MongoDB's
 * 2dsphere index and $geoNear need.
 * See apps/docs/checklists/done/location/nearby-places-dynamic-lookup-checklist.md.
 */
import type { PrismaClient } from "@mono/database";

export type GeoPoint = {
  type: "Point";
  /** [longitude, latitude] */
  coordinates: [number, number];
};

/** Null unless both coordinates are known. */
export const toGeoPoint = (
  latitude: number | null | undefined,
  longitude: number | null | undefined,
): GeoPoint | null =>
  typeof latitude === "number" && typeof longitude === "number"
    ? { type: "Point", coordinates: [longitude, latitude] }
    : null;

// A range match also skips null, missing and non-numeric values. One point
// outside the range would make the whole index build fail.
const VALID_COORDINATES = {
  latitude: { $gte: -90, $lte: 90 },
  longitude: { $gte: -180, $lte: 180 },
};

const INVALID_COORDINATES = {
  latitude: { $ne: null },
  longitude: { $ne: null },
  $nor: [VALID_COORDINATES],
};

const STALE_POINT = { geoPoint: { $ne: null }, $nor: [VALID_COORDINATES] };

type UpdateReply = { nModified?: number; writeErrors?: { errmsg?: string }[] };

/**
 * Rebuilds every geoPoint from latitude/longitude, then creates the 2dsphere
 * index. Safe to re-run. On a dry run, `filled` is every location that has
 * valid coordinates, including those already up to date.
 */
export const migrateLocationGeo = async (
  prisma: Pick<PrismaClient, "$runCommandRaw">,
  { dryRun = false }: { dryRun?: boolean } = {},
): Promise<{ filled: number; cleared: number; invalid: number }> => {
  const count = async (query: object) => {
    const reply = await prisma.$runCommandRaw({ count: "Location", query } as never);
    return Number((reply as { n?: number }).n ?? 0);
  };

  const updateMany = async (q: object, u: object) => {
    const reply = (await prisma.$runCommandRaw({
      update: "Location",
      updates: [{ q, u, multi: true }],
    } as never)) as UpdateReply;

    if (reply.writeErrors?.length) {
      throw new Error(reply.writeErrors[0]?.errmsg ?? "Location geoPoint update failed");
    }

    return Number(reply.nModified ?? 0);
  };

  const invalid = await count(INVALID_COORDINATES);

  if (dryRun) {
    return {
      filled: await count(VALID_COORDINATES),
      cleared: await count(STALE_POINT),
      invalid,
    };
  }

  // Pipeline update: the server reads the coordinates and writes the point in
  // one step per document, so a concurrent admin edit cannot be overwritten.
  const filled = await updateMany(VALID_COORDINATES, [
    { $set: { geoPoint: { type: "Point", coordinates: ["$longitude", "$latitude"] } } },
  ]);
  const cleared = await updateMany(STALE_POINT, { $set: { geoPoint: null } });

  await prisma.$runCommandRaw({
    createIndexes: "Location",
    indexes: [{ key: { geoPoint: "2dsphere" }, name: "Location_geoPoint_2dsphere" }],
  });

  return { filled, cleared, invalid };
};
