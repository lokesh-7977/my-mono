import { PrismaClient } from "@mono/database";

export const prisma = new PrismaClient({
  // Internal copy of latitude/longitude for the geo index; never in responses.
  omit: { location: { geoPoint: true } },
});
