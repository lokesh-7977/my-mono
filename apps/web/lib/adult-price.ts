/**
 * Prices shown before booking are what an adult pays: a child price is only shown once children are
 * added, or a trek would look cheaper than it is for most trekkers.
 */
type Fare = { price: number | null; adultPrice: number | null };

/** A departure's price for one adult: its single price, else its adult price. */
export const adultPriceOf = ({ price, adultPrice }: Fare) => price ?? adultPrice;

/** The lowest adult price among these departures, with its currency. */
export function adultStartingPrice<T extends Fare & { currency: string }>(departures: T[]): { price: number; currency: string } | null {
  let lowest: { price: number; currency: string } | null = null;
  for (const departure of departures) {
    const price = adultPriceOf(departure);
    if (price !== null && (lowest === null || price < lowest.price)) lowest = { price, currency: departure.currency };
  }
  return lowest;
}
