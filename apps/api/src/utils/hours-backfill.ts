import type { PrismaClient } from "@mono/database";

const SINGLE = /^\s*(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hour|hours)?\.?\s*$/i;

/** "4 hours" → "4", "4.5" → "4.5"; anything else (ranges, words) → null. */
export const normalizeHours = (value: string): string | null => {
  const match = SINGLE.exec(value);
  if (!match) return null;
  const hours = Number(match[1]);
  return hours > 0 && hours <= 48 ? String(Math.round(hours * 100) / 100) : null;
};

/**
 * ascentTime / descentTime are hours as a plain number string
 * (frontend-integration-checklist.md §3). Rewrites older free-text values
 * with one number ("4 hours" → "4") on routes and packages. Values that can't
 * be read as one number ("5 - 6 hours") are left unchanged and counted, for
 * staff to fix. Safe to re-run.
 */
export const backfillHours = async (prisma: PrismaClient) => {
  let fixed = 0;
  let unreadable = 0;
  const rows = [
    ...(await prisma.trekRoute.findMany({ select: { id: true, ascentTime: true, descentTime: true } }))
      .map((row) => ({ ...row, model: "trekRoute" as const })),
    ...(await prisma.package.findMany({ select: { id: true, ascentTime: true, descentTime: true } }))
      .map((row) => ({ ...row, model: "package" as const })),
  ];

  for (const row of rows) {
    const data: { ascentTime?: string; descentTime?: string } = {};
    for (const key of ["ascentTime", "descentTime"] as const) {
      const value = row[key];
      if (!value) continue;
      const normalized = normalizeHours(value);
      if (normalized === null) unreadable++;
      else if (normalized !== value) data[key] = normalized;
    }
    if (Object.keys(data).length === 0) continue;
    if (row.model === "trekRoute") await prisma.trekRoute.update({ where: { id: row.id }, data });
    else await prisma.package.update({ where: { id: row.id }, data });
    fixed++;
  }

  return { fixed, unreadable };
};
