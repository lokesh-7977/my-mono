// master-trek-routes-checklist.md §3: a route day's duration is one number of hours.
import { expect, it } from "vitest";
import { DayDurationSchema } from "./hours.validator.js";

it.each([[5, "5 hours"], [1, "1 hour"], ["5.5", "5.5 hours"], ["4 hrs", "4 hours"], ["5.5 hours", "5.5 hours"], ["", undefined]])("stores %j as %j", (sent, stored) => {
  expect(DayDurationSchema.parse(sent)).toBe(stored);
});

it.each(["5 - 6 hours", "about 5", "0", -2, 25])("refuses %j", (sent) => {
  expect(DayDurationSchema.safeParse(sent).success).toBe(false);
});
