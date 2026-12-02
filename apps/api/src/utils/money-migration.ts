import type { PrismaClient } from "@mono/database";

/** Old rupee fields (Float). Each becomes `<name>Paise`. */
const MONEY_FIELDS: Record<string, string[]> = {
  PackageSchedule: ["price", "adultPrice", "childPrice"],
  PackageBooking: ["subtotal", "discountAmount", "bookingFee", "totalAmount"],
  Payment: ["amount", "refundAmount"],
};

/**
 * Copies every rupee amount to its paise field where that field is missing.
 * Returns the number of documents per field (to change, on a dry run). The old
 * fields stay in place, so the previous API build can still be rolled back to.
 * Safe to re-run.
 */
export const migrateMoney = async (
  prisma: Pick<PrismaClient, "$runCommandRaw">,
  { dryRun = false }: { dryRun?: boolean } = {},
): Promise<Record<string, number>> => {
  const result: Record<string, number> = {};

  for (const [collection, fields] of Object.entries(MONEY_FIELDS)) {
    for (const field of fields) {
      const paiseField = `${field}Paise`;
      const query = { [field]: { $type: "number" }, [paiseField]: { $exists: false } };

      if (dryRun) {
        const reply = await prisma.$runCommandRaw({ count: collection, query } as never);
        result[`${collection}.${field}`] = Number((reply as { n?: number }).n ?? 0);
        continue;
      }

      const toPaise = { $toLong: { $round: [{ $multiply: [`$${field}`, 100] }, 0] } };
      const reply = (await prisma.$runCommandRaw({
        update: collection,
        updates: [{ q: query, u: [{ $set: { [paiseField]: toPaise } }], multi: true }],
      } as never)) as { nModified?: number; writeErrors?: { errmsg?: string }[] };

      if (reply.writeErrors?.length) {
        throw new Error(reply.writeErrors[0]?.errmsg ?? `${collection}.${field} update failed`);
      }

      result[`${collection}.${field}`] = Number(reply.nModified ?? 0);
    }
  }

  return result;
};
