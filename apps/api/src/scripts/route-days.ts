/**
 * Fills the route day details vendors start from (master-trek-routes-checklist.md §3).
 *
 *   pnpm route-days --export=route-days.json           every day, with what it has now
 *   pnpm route-days --import=route-days.json           dry run: checks the file, lists the changes
 *   pnpm route-days --import=route-days.json --apply   saves them
 *
 * Staff fill the file between export and import. null and left out fields are not changed.
 */
import { parse as parseJson } from "secure-json-parse";
import "dotenv/config";
import { readFile, writeFile } from "node:fs/promises";
import { z } from "zod";
import { prisma } from "../utils/prisma.js";
import { DayDurationSchema } from "../validators/hours.validator.js";

const option = (name: string) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const FIELDS = ["startLocation", "endLocation", "distanceKm", "duration", "altitude"] as const;

const FileSchema = z.array(z.object({
  id: z.string().min(1),
  startLocation: z.string().trim().min(1).nullish(),
  endLocation: z.string().trim().min(1).nullish(),
  distanceKm: z.number().positive().nullish(),
  duration: DayDurationSchema.nullish(),
  altitude: z.number().positive().max(9000, "Altitude is in metres").nullish(),
}));

const readDays = () => prisma.trekItineraryDay.findMany({
  orderBy: [{ routeId: "asc" }, { dayNumber: "asc" }],
  select: {
    id: true, dayNumber: true, title: true, startLocation: true, endLocation: true, distanceKm: true, duration: true, altitude: true,
    route: { select: { name: true, masterTrek: { select: { name: true } } } },
  },
});

try {
  const days = await readDays();
  const exportPath = option("export");
  const importPath = option("import");

  if (importPath) {
    const entries = FileSchema.parse(parseJson(await readFile(importPath, "utf8")));
    const byId = new Map(days.map((day) => [day.id, day]));
    const unknown = entries.filter(({ id }) => !byId.has(id)).map(({ id }) => id);
    if (unknown.length) throw new Error(`Days that don't exist: ${unknown.join(", ")}`);

    const changes = entries.flatMap(({ id, ...fields }) => {
      const data = Object.fromEntries(Object.entries(fields).filter(([field, value]) =>
        value != null && value !== byId.get(id)![field as (typeof FIELDS)[number]]));
      return Object.keys(data).length ? [{ id, data }] : [];
    });
    const apply = process.argv.includes("--apply");
    if (apply) await prisma.$transaction(changes.map(({ id, data }) => prisma.trekItineraryDay.update({ where: { id }, data })));
    console.log(JSON.stringify({ days: changes.length, applied: apply, changes }, null, 2));
  } else {
    if (exportPath) {
      await writeFile(exportPath, JSON.stringify(days.map(({ route, ...day }) => ({ ...day, trek: route.masterTrek.name, route: route.name })), null, 2));
      console.log(`Wrote ${exportPath}`);
    }
    console.log({ days: days.length, missing: Object.fromEntries(FIELDS.map((field) => [field, days.filter((day) => day[field] == null).length])) });
  }
} finally {
  await prisma.$disconnect();
}
