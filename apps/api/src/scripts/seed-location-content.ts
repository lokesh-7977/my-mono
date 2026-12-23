/**
 * Writes the page content in data/location-content.json onto the matching
 * Location rows (matched by name). This is the copy the web app used to
 * ship as a mock (apps/web/lib/location-mock.ts), moved into the database.
 *
 *   pnpm --filter api seed:location-content
 *
 * Run after backfill:location-slugs. Safe to re-run.
 */
import { parse as parseJson } from "secure-json-parse";
import "dotenv/config";
import { readFileSync } from "node:fs";
import { PrismaClient } from "@mono/database";

type LocationContent = {
  slug: string;
  name: string;
  tagline: string;
  heroImageUrl: string;
  overview: string;
  backdropTitle: string;
  backdrop: string;
  highlights: { title: string; description: string }[];
  generalInfo: { label: string; title: string; description: string }[];
};

const prisma = new PrismaClient();

const main = async () => {
  const entries = parseJson(
    readFileSync(new URL("./data/location-content.json", import.meta.url), "utf-8"),
  ) as LocationContent[];

  for (const { name, slug, ...content } of entries) {
    const matches = await prisma.location.findMany({
      where: { name: { equals: name, mode: "insensitive" } },
      select: { id: true, type: true, slug: true },
    });

    // Prefer the state-level row when a name exists at several levels.
    const target = matches.find((row) => row.type === "STATE") ?? matches[0];

    if (!target) {
      console.warn(`No Location named "${name}"; skipped.`);
      continue;
    }

    const slugOwner = await prisma.location.findUnique({ where: { slug } });
    const useSlug = !slugOwner || slugOwner.id === target.id;

    await prisma.location.update({
      where: { id: target.id },
      data: { ...content, ...(useSlug && { slug }) },
    });

    console.log(
      `Updated ${name} (${target.id})${useSlug ? ` as /location/${slug}` : `; slug "${slug}" is taken, kept ${target.slug}`}`,
    );
  }
};

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
