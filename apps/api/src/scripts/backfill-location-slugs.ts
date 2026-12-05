/**
 * Gives every Location without a slug a unique one (see utils/location-slug.ts).
 *
 * Run BEFORE `prisma db push` adds the unique index on Location.slug —
 * MongoDB rejects a unique index while several rows have no slug:
 *
 *   pnpm --filter @mono/database exec prisma generate
 *   pnpm --filter api backfill:location-slugs
 *   pnpm --filter @mono/database exec prisma db push
 *
 * Safe to re-run: rows that already have a slug keep it.
 * Pass --dry-run to print what would change without writing.
 */
import "dotenv/config";
import { PrismaClient } from "@mono/database";
import { assignLocationSlugs } from "../utils/location-slug.js";

const BATCH_SIZE = 500;
const dryRun = process.argv.includes("--dry-run");

const prisma = new PrismaClient();

const main = async () => {
  const rows = await prisma.location.findMany({
    select: { id: true, name: true, parentId: true, type: true, slug: true },
  });

  const taken = new Set(rows.flatMap((row) => (row.slug ? [row.slug] : [])));
  const missing = rows.filter((row) => !row.slug);

  if (!missing.length) {
    console.log(`All ${rows.length} locations already have a slug.`);
    return;
  }

  // Parent names come from the full set, so clashes resolve the same way
  // whether or not the parent itself already has a slug.
  const slugs = assignLocationSlugs(rows, taken);
  const updates = missing.map((row) => ({ id: row.id, slug: slugs.get(row.id)! }));

  console.log(`${missing.length} of ${rows.length} locations need a slug.`);
  for (const sample of updates.slice(0, 5)) {
    console.log(`  ${sample.id} -> ${sample.slug}`);
  }

  if (dryRun) {
    console.log("Dry run: nothing written.");
    return;
  }

  for (let i = 0; i < updates.length; i += BATCH_SIZE) {
    const batch = updates.slice(i, i + BATCH_SIZE);
    // No $transaction: Atlas aborts large multi-document transactions, and the
    // script is idempotent, so a partial run is simply resumed by re-running.
    for (let j = 0; j < batch.length; j += 50) {
      await Promise.all(
        batch.slice(j, j + 50).map(({ id, slug }) =>
          prisma.location.update({ where: { id }, data: { slug } }),
        ),
      );
    }
    console.log(`  wrote ${Math.min(i + BATCH_SIZE, updates.length)}/${updates.length}`);
  }

  console.log("Done.");
};

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
