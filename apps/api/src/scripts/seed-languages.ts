/**
 * Seeds the Language options (onboarding/language-options-checklist.md §2).
 *
 *   pnpm --filter api seed:languages [--dry-run]
 *
 * Create-only: a code that already exists is left as staff edited it, so
 * this is safe to re-run. sortOrder follows the seed order (English, Hindi
 * first) in steps of 10, leaving room for staff to insert between.
 */
import "dotenv/config";
import { PrismaClient } from "@mono/database";
import { uuidv7 } from "uuidv7";
import { LANGUAGE_SEED } from "./data/languages.js";

const dryRun = process.argv.includes("--dry-run");
const prisma = new PrismaClient();

const main = async () => {
  const existing = new Set(
    (await prisma.language.findMany({ select: { code: true } })).map((row: { code: unknown }) => row.code as string),
  );
  const missing = LANGUAGE_SEED
    .map((language, index) => ({ ...language, sortOrder: (index + 1) * 10 }))
    .filter((language) => !existing.has(language.code));

  console.log(`${existing.size} languages exist; ${missing.length} to create.`);

  if (dryRun || missing.length === 0) {
    missing.forEach((language) => console.log(`  + ${language.code} ${language.name}`));
    return;
  }

  await prisma.language.createMany({
    data: missing.map((language) => ({
      id: uuidv7(),
      code: language.code,
      name: language.name,
      nativeName: language.nativeName ?? null,
      sortOrder: language.sortOrder,
    })),
  });

  console.log(`Created ${missing.length} languages.`);
};

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
