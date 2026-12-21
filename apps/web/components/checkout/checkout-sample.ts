import type { CheckoutPrices, CheckoutTrip } from "./checkout-types";

/**
 * TEMPORARY: shown until the checkout loads the booking (POST /api/booking, then GET /api/booking/{id}/summary).
 * Delete this file when it does.
 */
export const SAMPLE_TRIP: CheckoutTrip = {
  packageTitle: "McLeod Ganj: Triund Trek with Travel Leaders",
  host: { name: "Rishabh Singh", avatarUrl: null, id: null },
  duration: "1 Night / 2 Days",
  startDate: "2027-01-21T00:00:00.000Z",
  endDate: "2027-01-22T12:00:00.000Z",
  cancelBefore: "2027-01-18T02:30:00.000Z",
  depositPercent: 20,
};

export const SAMPLE_PRICES = { adult: 1200, child: 700, currency: "INR", discount: 499, bookingFee: 0 };

/** The price summary for a group, as the sample prices it. */
export function samplePrices(adults: number, children: number): CheckoutPrices {
  const { adult, child, currency, discount, bookingFee } = SAMPLE_PRICES;
  const lines = [
    { count: adults, who: adults === 1 ? "adult" : "adults", each: adult },
    { count: children, who: children === 1 ? "child" : "children", each: child },
  ].filter((line) => line.count > 0);
  const total = lines.reduce((sum, line) => sum + line.count * line.each, 0) - discount + bookingFee;
  return { currency, lines, discount, bookingFee, total, deposit: Math.round(total * 0.2) };
}
