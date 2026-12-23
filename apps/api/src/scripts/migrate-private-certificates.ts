/** Dry-run by default. Requires --apply and --delete-public to migrate and remove exposed copies.
 * The manifest makes cleanup resumable if a process stops after the DB commit.
 */
import { parse as parseJson } from "secure-json-parse";
import { readFile, writeFile } from "node:fs/promises";
import { prisma } from "../utils/prisma.js";
import { copyToPrivate, deleteObject, headObject, rootedKey } from "../lib/r2.service.js";
import config from "../config/index.js";
const apply = process.argv.includes("--apply");
const removePublic = process.argv.includes("--delete-public");
const manifestPath = process.argv.find(a => a.startsWith("--manifest="))?.slice(11) ?? "certificate-migration.json";
type Entry = { mediaId: string; oldUrl: string; oldKey: string; newKey: string; complete?: boolean };
let entries: Entry[] = [];
try { entries = parseJson(await readFile(manifestPath, "utf8")); } catch (error: any) { if (error.code !== "ENOENT") throw error; }
for (const media of await prisma.media.findMany({ where: { purpose: "CERTIFICATE", url: { startsWith: config.R2_PUBLIC_URL + "/" } } })) {
  if (!entries.some(e => e.mediaId === media.id)) entries.push({ mediaId: media.id, oldUrl: media.url, oldKey: media.key, newKey: rootedKey(`private-certificates/${media.id}`) });
}
console.log({ pending: entries.filter(e => !e.complete).length, apply, removePublic });
if (apply) {
  if (!removePublic) throw new Error("Use --delete-public with --apply after reviewing the private bucket and manifest");
  await writeFile(manifestPath, JSON.stringify(entries, null, 2));
  for (const entry of entries.filter(e => !e.complete)) {
    const media = await prisma.media.findUniqueOrThrow({ where: { id: entry.mediaId } });
    if (!media.url.startsWith("private://")) {
      await copyToPrivate(entry.oldKey, entry.newKey);
      const copied = await headObject(entry.newKey, true);
      if (!copied || copied.size !== media.size) throw new Error(`Private copy validation failed: ${media.id}`);
      await prisma.$transaction(async tx => {
        await tx.userCertification.updateMany({ where: { certificateUrl: entry.oldUrl }, data: { certificateUrl: `private://${entry.newKey}` } });
        await tx.media.update({ where: { id: entry.mediaId }, data: { key: entry.newKey, url: `private://${entry.newKey}` } });
      });
    }
    await deleteObject(entry.oldKey);
    entry.complete = true;
    await writeFile(manifestPath, JSON.stringify(entries, null, 2));
  }
}
const legacy = await prisma.userCertification.count({ where: { NOT: { certificateUrl: { startsWith: "private://" } } } });
console.log({ legacyDocumentsRemaining: legacy });
await prisma.$disconnect();
