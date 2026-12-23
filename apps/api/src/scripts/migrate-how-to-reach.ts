/**
 * One-off migration: MasterTrek.howToReach from a single string to a list of
 * { mode, description } (how-to-reach-data-structure-checklist.md).
 *
 * Run BEFORE deploying the API build that expects the list — Prisma cannot
 * read a trek whose howToReach is still a string:
 *
 *   pnpm --filter api migrate:how-to-reach -- --dry-run
 *   pnpm --filter api migrate:how-to-reach
 *
 * 1. The six seeded treks are rebuilt from packages/database/trek-raw-data/*.json
 *    (matched by slug, then by name), not parsed out of the old string.
 * 2. Any other trek still holding a string gets it wrapped as one option.
 * Uses raw MongoDB commands, so it works on documents of either shape.
 * Safe to re-run.
 */
import { parse as parseJson } from "secure-json-parse";
import "dotenv/config";
import { readdirSync, readFileSync } from "node:fs";
import { PrismaClient } from "@mono/database";
import { fromLegacyString, fromRawTrekData, type TransportOption } from "../utils/how-to-reach.js";

import { readMigrationTreks, migrationUpdateFilter, type RawTrekDoc } from "../utils/how-to-reach-migration.js";

const dryRun = process.argv.includes("--dry-run");
const RAW_DIR = new URL("../../../../packages/database/trek-raw-data/", import.meta.url);

const prisma = new PrismaClient();


const setHowToReach = async (trek: RawTrekDoc, value: TransportOption[]) => {
  if (dryRun || Array.isArray(trek.howToReach)) return;

  await prisma.$runCommandRaw({
    update: "MasterTrek",
    updates: [{ q: migrationUpdateFilter(trek), u: { $set: { howToReach: value } } }],
  });
};

const main = async () => {
  const treks = await readMigrationTreks(prisma);
  const done = new Set<string>();

  // 1. Seeded treks from the raw source data.
  for (const file of readdirSync(RAW_DIR).filter((name) => name.endsWith(".json"))) {
    const raw = parseJson(readFileSync(new URL(file, RAW_DIR), "utf-8")) as {
      slug?: string;
      title?: string;
      how_to_reach?: unknown;
    };
    const options = fromRawTrekData(raw.how_to_reach);
    const norm = (v?: string) => (v ?? "").trim().toLowerCase();

    const trek =
      treks.find((t) => raw.slug && norm(t.slug) === norm(raw.slug)) ??
      treks.find((t) => raw.title && norm(t.name) === norm(raw.title));

    if (!trek) {
      console.warn(`${file}: no matching trek (slug "${raw.slug}", title "${raw.title}"); skipped.`);
      continue;
    }

    if (Array.isArray(trek.howToReach)) {
      done.add(trek._id);
      continue;
    }

    if (!options.length) {
      console.warn(`${file}: no how_to_reach entries; left for step 2.`);
      continue;
    }

    await setHowToReach(trek, options);
    done.add(trek._id);
    console.log(`${trek.name}: ${options.length} options from ${file}`);
  }

  // 2. Everything else that still holds the old string (or nothing at all).
  for (const trek of treks) {
    if (done.has(trek._id) || Array.isArray(trek.howToReach)) continue;

    const options =
      typeof trek.howToReach === "string" ? fromLegacyString(trek.howToReach) : [];

    await setHowToReach(trek, options);
    console.log(`${trek.name}: wrapped old text as ${options.length} option(s)`);
  }

  console.log(dryRun ? "Dry run: nothing written." : "Done.");
};

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
