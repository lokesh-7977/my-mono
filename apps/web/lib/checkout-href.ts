/** What a checkout is for. Nothing is booked until the trekker proceeds to payment, so it all travels in the address. */
export interface CheckoutChoice {
  packageId: string;
  scheduleId: string;
  adults: number;
  children: number;
}

/** "/checkout?package=…&date=…&adults=2&children=1"; without children, "children" is left out (read as 0). */
export function checkoutHref({ packageId, scheduleId, adults, children }: CheckoutChoice): string {
  const params = new URLSearchParams({ package: packageId, date: scheduleId, adults: String(adults), ...(children > 0 && { children: String(children) }) });
  return `/checkout?${params}`;
}

const count = (value: string | string[] | undefined) => (typeof value === "string" && /^\d{1,3}$/.test(value) ? Number(value) : null);

/** The choice from the page's search params, or null when it is missing or makes no sense (no adult). */
export function parseCheckoutChoice(params: Record<string, string | string[] | undefined>): CheckoutChoice | null {
  const { package: packageId, date: scheduleId } = params;
  const adults = count(params.adults);
  const children = count(params.children ?? "0");
  if (typeof packageId !== "string" || typeof scheduleId !== "string" || !adults || children === null) return null;
  return { packageId, scheduleId, adults, children };
}
