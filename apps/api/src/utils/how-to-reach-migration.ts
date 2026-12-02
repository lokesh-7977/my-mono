import type { PrismaClient } from "@mono/database";

export type RawTrekDoc = {
  _id: string;
  name?: string;
  slug?: string;
  howToReach?: unknown;
};

/** Keyset pagination also handles batches shortened by MongoDB's response size limit. */
export async function readMigrationTreks(prisma: Pick<PrismaClient, "$runCommandRaw">) {
  const treks: RawTrekDoc[] = [];
  let lastId: string | undefined;
  while (true) {
    const result = await prisma.$runCommandRaw({
      find: "MasterTrek",
      filter: lastId === undefined ? {} : { _id: { $gt: lastId } },
      sort: { _id: 1 },
      projection: { _id: 1, name: 1, slug: 1, howToReach: 1 },
      limit: 200,
      batchSize: 200,
      singleBatch: true,
    }) as unknown as { cursor: { firstBatch: RawTrekDoc[] } };
    const batch = result.cursor.firstBatch;
    if (batch.length === 0) return treks;
    treks.push(...batch);
    lastId = batch[batch.length - 1]!._id;
  }
}

/** Match the inspected value so a concurrent editor's change is preserved. */
export function migrationUpdateFilter(trek: RawTrekDoc) {
  return {
    _id: trek._id,
    howToReach: trek.howToReach === undefined
      ? { $exists: false }
      : { $eq: trek.howToReach },
  };
}
