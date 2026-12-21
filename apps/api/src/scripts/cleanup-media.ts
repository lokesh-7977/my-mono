/**
 * Deletes uploads that nothing uses: never confirmed, never attached, or
 * replaced later (admin-access-checklist.md §8). Dry run unless --apply.
 *
 *   pnpm media:cleanup [--days=30] [--apply]
 *
 * The fields to check are read from the Prisma schema, so a new image field
 * named ...Url, ...Urls or ...Images is covered without a change here. Files
 * younger than --days are kept: someone may still be filling a form.
 */
import "dotenv/config";
import { readFile } from "node:fs/promises";
import { deleteObject } from "../lib/r2.service.js";
import { imageFields } from "../utils/image-fields.js";
import { prisma } from "../utils/prisma.js";

const apply = process.argv.includes("--apply");
const days = Number(process.argv.find((arg) => arg.startsWith("--days="))?.slice(7) ?? 30);
if (!Number.isFinite(days) || days < 1) throw new Error("--days must be 1 or more");

type Reader = { findMany(args: object): Promise<Array<Record<string, string | string[] | null>>> };

const readUsedUrls = async () => {
  const schema = await readFile(new URL("../../../../packages/database/prisma/schema.prisma", import.meta.url), "utf8");
  const used = new Set<string>();
  const checked: string[] = [];

  for (const { model, fields } of imageFields(schema)) {
    const rows = await (prisma as unknown as Record<string, Reader>)[model[0]!.toLowerCase() + model.slice(1)]!
      .findMany({ select: Object.fromEntries(fields.map((field) => [field, true])) });
    for (const url of rows.flatMap((row) => fields.flatMap((field) => row[field] ?? []))) used.add(url);
    checked.push(...fields.map((field) => `${model}.${field}`));
  }

  // Finding no fields means the schema was misread, and every file would look unused.
  if (checked.length < 10) throw new Error(`Only ${checked.length} image fields found in the schema; nothing was deleted`);
  return { used, checked };
};

try {
  const old = await prisma.media.findMany({
    where: { createdAt: { lt: new Date(Date.now() - days * 86_400_000) } },
    select: { id: true, key: true, url: true, purpose: true, size: true, status: true },
  });
  // Read after the uploads, so one attached meanwhile counts as used.
  const { used, checked } = await readUsedUrls();
  const unused = old.filter(({ url }) => !used.has(url));

  console.log({
    checked,
    olderThanDays: days,
    uploads: old.length,
    unused: unused.length,
    megabytes: Math.round(unused.reduce((sum, { size }) => sum + size, 0) / 1e5) / 10,
    byPurpose: unused.reduce<Record<string, number>>((counts, { purpose }) => ({ ...counts, [purpose]: (counts[purpose] ?? 0) + 1 }), {}),
    apply,
  });

  if (apply) {
    let deleted = 0;
    for (const media of unused) {
      try {
        await deleteObject(media.key, media.url.startsWith("private://"));
        await prisma.media.delete({ where: { id: media.id } });
        deleted++;
      } catch (error) {
        console.error(`Kept ${media.key}: ${(error as Error).message}`);
      }
    }
    console.log({ deleted });
  }
} finally {
  await prisma.$disconnect();
}
