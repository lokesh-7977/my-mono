/**
 * Run after EVERY `prisma db push`. Fills Location.geoPoint and creates the
 * indexes the Prisma schema cannot declare; a push may drop them.
 *
 *   pnpm --filter api db:audit       (first, before the push)
 *   pnpm --filter api db:post-push
 *
 * - Location: 2dsphere, for nearby locations
 * - Payment: one payment per gateway order id
 * - Session: MongoDB deletes expired sessions from now on
 *
 * Safe to re-run.
 */
import "dotenv/config";
import { PrismaClient } from "@mono/database";
import { createExtraIndexes } from "../utils/db-integrity.js";
import { migrateLocationGeo } from "../utils/location-geo.js";

const prisma = new PrismaClient();

const main = async () => {
  const { filled, cleared, invalid } = await migrateLocationGeo(prisma);
  console.log(`Geo points: ${filled} written, ${cleared} cleared. 2dsphere index is in place.`);

  if (invalid) {
    console.warn(`${invalid} location(s) have out-of-range coordinates and get no geo point.`);
  }

  await createExtraIndexes(prisma);
  console.log("Payment and Session indexes are in place.");
};

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
