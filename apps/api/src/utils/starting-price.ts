type Fare = { price: number | null; adultPrice: number | null; childPrice: number | null };

/**
 * What a departure costs "from": its single price, else the lower of the adult
 * and child price. A free child is ignored, or the trek would look free.
 */
export const scheduleDisplayPrice = ({ price, adultPrice, childPrice }: Fare): number | null => {
  if (price !== null) return price;
  const paid = [adultPrice, childPrice || null].filter((value): value is number => value !== null);
  return paid.length ? Math.min(...paid) : null;
};

/** The cheapest departure's price and currency. */
export const startingFare = (schedules: Array<Fare & { currency: string }>) => {
  let startingPrice: number | null = null;
  let currency: string | null = null;

  for (const schedule of schedules) {
    const price = scheduleDisplayPrice(schedule);
    if (price !== null && (startingPrice === null || price < startingPrice)) {
      startingPrice = price;
      currency = schedule.currency;
    }
  }

  return { startingPrice, currency };
};
