type Fare = { price: number | null; adultPrice: number | null; childPrice: number | null };

/** The advertised fare for one adult on this departure. */
export const scheduleDisplayPrice = ({ price, adultPrice }: Fare): number | null =>
  price ?? adultPrice;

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
