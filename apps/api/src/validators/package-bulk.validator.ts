import { z } from "@hono/zod-openapi";
import { PackageItineraryDaySchema, CreatePackageScheduleSchema, UpdatePackageScheduleSchema } from "./package.validator.js";
export const ReplaceItinerarySchema = z.object({
  routeId: z.string().min(1).optional(),
  itineraryType: z.enum(["MULTI_DAY", "SINGLE_DAY"]),
  days: z.array(PackageItineraryDaySchema.safeExtend({ id: z.string().min(1).optional() })).min(1).max(366).refine(days => new Set(days.map(day => day.dayNumber)).size === days.length, "Day numbers must be unique"),
});
export const SaveSchedulesSchema = z.object({
  create: z.array(CreatePackageScheduleSchema).max(366).default([]),
  update: z.array(UpdatePackageScheduleSchema.extend({ id: z.string().min(1) })).max(366).default([]),
}).refine(v => v.create.length + v.update.length > 0 && v.create.length + v.update.length <= 366, "Provide 1 to 366 entries");
