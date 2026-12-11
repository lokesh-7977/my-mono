import type { PrismaClient } from "@mono/database";

/**
 * Existing TrekRoute and Package documents predate `itineraryType`
 * (master-trek-routes-checklist.md §2): mark them MULTI_DAY so Prisma can read
 * the required field. Existing days keep their dayNumber. Safe to re-run.
 */
export const backfillItineraryTypes = async (prisma: PrismaClient) => {
  const results: Record<string, number> = {};

  for (const collection of ["TrekRoute", "Package"]) {
    const result = (await prisma.$runCommandRaw({
      update: collection,
      updates: [
        {
          q: { itineraryType: { $exists: false } },
          u: { $set: { itineraryType: "MULTI_DAY" } },
          multi: true,
        },
      ],
    })) as { nModified?: number };

    results[collection] = result.nModified ?? 0;
  }

  return results;
};
