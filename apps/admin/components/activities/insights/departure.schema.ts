import { z } from "zod";
import type { Departure, DeparturePrices } from "@/api/package/package.types";

export const REASON_MAX = 500;

const price = z
  .string()
  .trim()
  .refine((value) => Number(value) > 0 && /^\d+(\.\d{0,2})?$/.test(value), "Enter a price above 0, with at most 2 decimals");

/** A departure has one price for everyone, or an adult and a child price. If it has both, bookings are charged the single price. */
export const hasSplitPrice = (departure: Departure) => departure.price === null;

/** Prices as typed, in rupees. `childPrice` is only used (and checked) with a split price. */
export const priceSchema = (split: boolean) => z.object({ price, childPrice: split ? price : z.string() });
export type PriceValues = z.infer<ReturnType<typeof priceSchema>>;

const asText = (amount: number | null) => (amount !== null ? String(amount) : "");

export const priceValues = (departure: Departure): PriceValues => ({
  price: asText(hasSplitPrice(departure) ? departure.adultPrice : departure.price),
  childPrice: asText(departure.childPrice),
});

/** Clears the other kind of price: the API refuses a departure with both. */
export const toPrices = (values: PriceValues, split: boolean): DeparturePrices =>
  split ? { price: null, adultPrice: Number(values.price), childPrice: Number(values.childPrice) } : { price: Number(values.price), adultPrice: null, childPrice: null };

export const cancelSchema = z.object({
  reason: z.string().trim().min(5, "Give a reason of at least 5 characters").max(REASON_MAX, `Keep it under ${REASON_MAX} characters`),
});
export type CancelValues = z.infer<typeof cancelSchema>;
