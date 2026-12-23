/** Reads give rupees under the API's field names; stored paise stay internal. */
import { parse as parseJson } from "secure-json-parse";
import { expect, it } from "vitest";
import { prisma } from "./prisma.js";

/** The real client, with the database replaced by fixed rows. */
const returning = (rows: unknown) =>
  prisma.$extends({
    query: { $allModels: { $allOperations: async () => rows as never } },
  });

const asJson = (value: unknown) => parseJson(JSON.stringify(value));

const schedule = { id: "s", pricePaise: 1999, adultPricePaise: null, childPricePaise: null };
const inRupees = { id: "s", price: 19.99, adultPrice: null, childPrice: null };

it("converts whole rows", async () => {
  const rows = await returning([schedule]).packageSchedule.findMany();
  expect(asJson(rows)).toEqual([inRupees]);
});

it("converts rows nested in other models", async () => {
  const packages = await returning([{ id: "p", schedules: [schedule] }]).package.findMany({
    include: { schedules: true },
  });
  expect(asJson(packages)).toEqual([{ id: "p", schedules: [inRupees] }]);
});

it("converts selected booking and payment amounts", async () => {
  const rows = await returning([
    { totalAmountPaise: 5997, payments: [{ amountPaise: 1500 }] },
  ]).packageBooking.findMany({
    select: { totalAmount: true, payments: { select: { amount: true } } },
  });
  expect(asJson(rows)).toEqual([{ totalAmount: 59.97, payments: [{ amount: 15 }] }]);
});
