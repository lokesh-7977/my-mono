/**
 * One-off: copies rupee amounts (Float) to the integer ...Paise fields.
 *
 *   pnpm --filter api db:migrate-money --dry-run
 *   pnpm --filter api db:migrate-money
 *
 * Stop the old API first, run this, then start the new build: the new build
 * cannot read bookings and payments without paise, and anything the old build
 * writes after this run has only rupees. Safe to re-run.
 */
import "dotenv/config";
import { PrismaClient } from "@mono/database";
import { migrateMoney } from "../utils/money-migration.js";

const dryRun = process.argv.includes("--dry-run");

const prisma = new PrismaClient();

const main = async () => {
  console.table(await migrateMoney(prisma, { dryRun }));
  console.log(dryRun ? "Dry run: nothing written." : "Done.");
};

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
