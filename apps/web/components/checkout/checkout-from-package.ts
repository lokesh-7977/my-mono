import type { PackageDetail, PackageSchedule } from "@/api/package/package.types";
import type { PriceLine } from "@/components/trek/package-details/price-breakdown";
import type { CheckoutPrices, CheckoutTrip } from "./checkout-types";

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/** "1 Night / 2 Days", "1 Day" or "6 Hours". */
function durationOf({ durationDays, durationHours }: PackageDetail): string {
  if (durationHours) return plural(durationHours, "Hour", "Hours");
  const days = durationDays ?? 1;
  return days > 1 ? `${plural(days - 1, "Night", "Nights")} / ${plural(days, "Day", "Days")}` : "1 Day";
}

/** The trek and date being booked, as the Order Summary shows them; the trekkers come from the checkout. */
export function checkoutTrip(pkg: PackageDetail, departure: PackageSchedule): Omit<CheckoutTrip, "trekkers"> {
  return {
    packageTitle: pkg.title ?? pkg.trekInfo.name,
    host: { name: pkg.trekLeader.name ?? "Your host", avatarUrl: pkg.trekLeader.avatarUrl, id: pkg.trekLeader.hostId },
    duration: durationOf(pkg),
    startDate: departure.startDate,
    endDate: departure.endDate,
    cancellationPolicy: departure.cancellationPolicy,
  };
}

/**
 * What the group pays, priced as the API prices a booking: the single price for everyone, else adult and child
 * prices; no discount or fee today. Null when the date has no price.
 */
export function checkoutPrices({ price, adultPrice, childPrice, currency }: PackageSchedule, { adults, children }: CheckoutTrip["trekkers"]): CheckoutPrices | null {
  const adult = price ?? adultPrice;
  const child = price ?? childPrice;
  if (adult === null || (children > 0 && child === null)) return null;
  const lines: PriceLine[] = [
    { count: adults, who: adults === 1 ? "adult" : "adults", each: adult },
    { count: children, who: children === 1 ? "child" : "children", each: child ?? 0 },
  ].filter(({ count }) => count > 0);
  return { currency, lines, discount: 0, bookingFee: 0, total: lines.reduce((sum, { count, each }) => sum + count * each, 0) };
}
