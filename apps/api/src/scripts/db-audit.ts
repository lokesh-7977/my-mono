/**
 * Read-only check to run BEFORE `prisma db push`: lists data that would make
 * an index build fail, and what db:post-push would change.
 *
 *   pnpm --filter api db:audit
 *
 * Exits with code 1 when something has to be fixed first.
 */
import "dotenv/config";
import { PrismaClient } from "@mono/database";
import { auditDatabase } from "../utils/db-integrity.js";
import { migrateLocationGeo } from "../utils/location-geo.js";

const prisma = new PrismaClient();

const main = async () => {
  const { blockers, warnings } = await auditDatabase(prisma);
  const geo = await migrateLocationGeo(prisma, { dryRun: true });
  const expiredSessions = await prisma.session.count({
    where: { expiresAt: { lte: new Date() } },
  });

  console.log(`Locations with coordinates: ${geo.filled}; stale geo points: ${geo.cleared}`);
  console.log(`Expired sessions that db:post-push will let MongoDB delete: ${expiredSessions}`);

  if (geo.invalid) {
    warnings.push(`${geo.invalid} location(s) have out-of-range coordinates`);
  }

  for (const warning of warnings) console.warn(`WARNING  ${warning}`);
  for (const blocker of blockers) console.error(`BLOCKER  ${blocker}`);

  if (blockers.length) {
    console.error("Fix the blockers before running `prisma db push`.");
    process.exitCode = 1;
  } else {
    console.log("No blockers: safe to run `prisma db push`, then db:post-push.");
  }
};

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
