/**
 * Converts free-text User.languages ("Hindi", "hindi") to language codes
 * ("hi") (onboarding/language-options-checklist.md §4). Run after
 * seed:languages.
 *
 *   pnpm --filter api migrate:user-languages [--dry-run]
 *
 * A value matches a language by code, English name or native name, ignoring
 * case. Values that match nothing are kept unchanged and reported, so staff
 * can add the language or fix the profile.
 */
import "dotenv/config";
import { PrismaClient } from "@mono/database";

const dryRun = process.argv.includes("--dry-run");
const prisma = new PrismaClient();

const main = async () => {
  const languages = await prisma.language.findMany({
    select: { code: true, name: true, nativeName: true },
  });
  const byKey = new Map<string, string>();

  for (const language of languages) {
    for (const key of [language.code, language.name, language.nativeName]) {
      if (key) byKey.set(String(key).trim().toLowerCase(), language.code as string);
    }
  }

  const users = await prisma.user.findMany({
    where: { languages: { isEmpty: false } },
    select: { id: true, languages: true },
  });

  const unmatched = new Map<string, number>();
  let changed = 0;

  for (const user of users) {
    const values = user.languages as string[];
    const codes = values.map((value) => {
      const code = byKey.get(value.trim().toLowerCase());
      if (!code) unmatched.set(value, (unmatched.get(value) ?? 0) + 1);
      return code ?? value;
    });
    const next = [...new Set(codes)];

    if (next.join("\u0000") === values.join("\u0000")) continue;

    changed += 1;
    console.log(`${user.id}: ${JSON.stringify(values)} -> ${JSON.stringify(next)}`);

    if (!dryRun) {
      await prisma.user.update({ where: { id: user.id }, data: { languages: next } });
    }
  }

  console.log(`${dryRun ? "Would update" : "Updated"} ${changed} of ${users.length} users.`);

  if (unmatched.size > 0) {
    console.log("Values matching no language (left unchanged):");
    for (const [value, count] of unmatched) console.log(`  "${value}" x${count}`);
  }
};

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
