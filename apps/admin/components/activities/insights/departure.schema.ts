import { z } from "zod";
import type { Departure, DepartureUpdate } from "@/api/package/package.types";
import { bookedSeats, CAN_CHANGE_GROUP_SIZE } from "./departure-utils";

export const REASON_MAX = 500;

const price = z
  .string()
  .trim()
  .refine((value) => Number(value) > 0 && /^\d+(\.\d{0,2})?$/.test(value), "Enter a price above 0, with at most 2 decimals");

/** A departure has one price for everyone, or an adult and a child price. If it has both, bookings are charged the single price. */
export const hasSplitPrice = (departure: Departure) => departure.price === null;

export const GROUP_SIZE_MAX = 500;

/** A departure as typed, prices in rupees. `childPrice` is only used (and checked) with a split price. */
export const departureSchema = (departure: Departure) => {
  const booked = bookedSeats(departure);
  return z.object({
    price,
    childPrice: hasSplitPrice(departure) ? price : z.string(),
    groupSize: z
      .string()
      .trim()
      .refine((value) => /^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= GROUP_SIZE_MAX, `Enter a whole number from 1 to ${GROUP_SIZE_MAX}`)
      .refine((value) => Number(value) >= booked, `${booked} seats are booked, so it can't be lower`),
  });
};
export type DepartureValues = z.infer<ReturnType<typeof departureSchema>>;

const asText = (amount: number | null) => (amount !== null ? String(amount) : "");

export const departureValues = (departure: Departure): DepartureValues => ({
  price: asText(hasSplitPrice(departure) ? departure.adultPrice : departure.price),
  childPrice: asText(departure.childPrice),
  groupSize: String(departure.maxParticipants),
});

/** Clears the other kind of price: the API refuses a departure with both. */
export const toDepartureUpdate = (values: DepartureValues, split: boolean): DepartureUpdate => ({
  ...(CAN_CHANGE_GROUP_SIZE && { maxParticipants: Number(values.groupSize) }),
  ...(split ? { price: null, adultPrice: Number(values.price), childPrice: Number(values.childPrice) } : { price: Number(values.price), adultPrice: null, childPrice: null }),
});

export const cancelSchema = z.object({
  reason: z.string().trim().min(5, "Give a reason of at least 5 characters").max(REASON_MAX, `Keep it under ${REASON_MAX} characters`),
});
export type CancelValues = z.infer<typeof cancelSchema>;
