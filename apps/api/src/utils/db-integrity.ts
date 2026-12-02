/**
 * Database rules the Prisma schema cannot express for MongoDB, and a read-only
 * check for data that would break the ones it can.
 * Used by scripts/db-audit.ts and scripts/db-post-push.ts.
 */
import type { PrismaClient } from "@mono/database";

type RawClient = Pick<PrismaClient, "$runCommandRaw">;

const MAX_REPORTED = 50;

const aggregate = async <Row>(
  prisma: RawClient,
  collection: string,
  pipeline: object[],
): Promise<Row[]> => {
  const reply = await prisma.$runCommandRaw({
    aggregate: collection,
    pipeline: [...pipeline, { $limit: MAX_REPORTED }],
    cursor: { batchSize: MAX_REPORTED },
  } as never);

  return (reply as unknown as { cursor: { firstBatch: Row[] } }).cursor.firstBatch;
};

const UNIQUE_KEYS: { collection: string; fields: string[]; match?: object }[] = [
  { collection: "PackageItineraryDay", fields: ["packageId", "dayNumber"] },
  { collection: "TrekItineraryDay", fields: ["routeId", "dayNumber"] },
  { collection: "Location", fields: ["slug"], match: { slug: { $type: "string" } } },
  {
    collection: "Payment",
    fields: ["gatewayOrderId"],
    match: { gatewayOrderId: { $type: "string" } },
  },
];

/**
 * Read-only. Blockers make an index build fail and must be fixed by hand
 * first; warnings do not. Each check lists at most 50 records.
 */
export const auditDatabase = async (
  prisma: RawClient,
): Promise<{ blockers: string[]; warnings: string[] }> => {
  const blockers: string[] = [];
  const warnings: string[] = [];

  for (const { collection, fields, match } of UNIQUE_KEYS) {
    const duplicates = await aggregate<{ _id: object; ids: string[] }>(prisma, collection, [
      ...(match ? [{ $match: match }] : []),
      {
        $group: {
          _id: Object.fromEntries(fields.map((field) => [field, `$${field}`])),
          ids: { $push: "$_id" },
          count: { $sum: 1 },
        },
      },
      { $match: { count: { $gt: 1 } } },
    ]);

    for (const { _id, ids } of duplicates) {
      blockers.push(`Duplicate ${collection} ${JSON.stringify(_id)}: ${ids.join(", ")}`);
    }
  }

  // A MongoDB unique index counts "no slug" as a value, so it allows only one.
  const noSlug = (await prisma.$runCommandRaw({
    count: "Location",
    query: { slug: null },
  })) as { n?: number };

  if (Number(noSlug.n ?? 0) > 1) {
    blockers.push(
      `${noSlug.n} locations have no slug: run \`pnpm --filter api backfill:location-slugs\``,
    );
  }

  const orphanTeams = await aggregate<{ _id: string; locationId: string }>(prisma, "Team", [
    { $match: { locationId: { $type: "string" } } },
    {
      $lookup: { from: "Location", localField: "locationId", foreignField: "_id", as: "location" },
    },
    { $match: { location: { $size: 0 } } },
    { $project: { locationId: 1 } },
  ]);

  for (const team of orphanTeams) {
    warnings.push(`Team points at a missing location: ${team._id} -> ${team.locationId}`);
  }

  return { blockers, warnings };
};

/** Safe to re-run: creating an index that already exists does nothing. */
export const createExtraIndexes = async (prisma: RawClient): Promise<void> => {
  // Partial, because a payment has no order id until Razorpay returns one. The
  // plain index in the Prisma schema stays: it serves the webhook lookup.
  await prisma.$runCommandRaw({
    createIndexes: "Payment",
    indexes: [
      {
        key: { gatewayOrderId: 1 },
        name: "Payment_gatewayOrderId_unique",
        unique: true,
        partialFilterExpression: { gatewayOrderId: { $type: "string" } },
      },
    ],
  });

  // MongoDB deletes each session once its expiresAt has passed.
  await prisma.$runCommandRaw({
    createIndexes: "Session",
    indexes: [{ key: { expiresAt: 1 }, name: "Session_expiresAt_ttl", expireAfterSeconds: 0 }],
  });
};
