/**
 * Fills Location.ancestorIds and Location.depth for every row
 * (location-lookup-checklist.md §5, utils/location-ancestry.ts).
 *
 *   pnpm --filter @mono/database exec prisma db push   (adds the fields and index)
 *   pnpm --filter api backfill:location-ancestors [--dry-run]
 *
 * Safe to re-run: only rows whose stored values differ are written. The
 * location seeds call recomputeLocationAncestry() themselves.
 */
import "dotenv/config";
import { PrismaClient } from "@mono/database";
import { ancestryChanged, computeAncestry } from "../utils/location-ancestry.js";

const BATCH_SIZE = 500;

/** Recomputes ancestry for all locations; returns how many rows changed. */
export const recomputeLocationAncestry = async (
  client: PrismaClient,
  { dryRun = false }: { dryRun?: boolean } = {},
): Promise<{ total: number; changed: number }> => {
  const rows = await client.location.findMany({
    select: { id: true, parentId: true, ancestorIds: true, depth: true },
  });
  const computed = computeAncestry(rows);
  const updates = rows.flatMap((row) => {
    const next = computed.get(row.id)!;
    return ancestryChanged(row, next) ? [{ id: row.id, ...next }] : [];
  });

  if (!dryRun) {
    for (let i = 0; i < updates.length; i += BATCH_SIZE) {
      // Raw bulk update: one round trip per batch instead of one per row.
      await client.$runCommandRaw({
        update: "Location",
        updates: updates.slice(i, i + BATCH_SIZE).map((u) => ({
          q: { _id: u.id },
          u: { $set: { ancestorIds: u.ancestorIds, depth: u.depth } },
        })),
      } as never);
    }
  }

  return { total: rows.length, changed: updates.length };
};

if (process.argv[1]?.includes("backfill-location-ancestors")) {
  const prisma = new PrismaClient();
  const dryRun = process.argv.includes("--dry-run");

  recomputeLocationAncestry(prisma, { dryRun })
    .then(({ total, changed }) => {
      console.log(`${dryRun ? "Dry run: would update" : "Updated"} ${changed} of ${total} locations.`);
    })
    .catch((error) => {
      console.error("Location ancestry backfill failed:", error);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
