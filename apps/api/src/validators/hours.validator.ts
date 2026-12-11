import { z } from "@hono/zod-openapi";

/**
 * Walking time in hours (ascent/descent cards). Accepts a number or a numeric
 * string (4, 4.5, "4.5"), up to 48 hours in half-hour steps or finer, and
 * stores it as a plain number string ("4.5"); the web app adds the unit.
 * Free text such as "4-5 hrs" is refused (frontend-integration-checklist.md §3).
 */
export const HoursSchema = z
  .union([z.number(), z.string().trim().regex(/^\d+(\.\d+)?$/, "Hours must be a number, e.g. 4.5")])
  .transform((value) => Number(value))
  .pipe(z.number().positive("Hours must be more than 0").max(48, "Hours must be at most 48"))
  .transform((hours) => String(Math.round(hours * 100) / 100))
  .openapi({
    type: "number",
    description: "Hours as a number (4.5). Returned as a numeric string (\"4.5\").",
    example: 4.5,
  });
