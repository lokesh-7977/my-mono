import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPackageById } from "@/api/package/package.api";
import { Checkout } from "@/components/checkout/checkout";
import { checkoutTrip } from "@/components/checkout/checkout-from-package";
import { childPolicyOf } from "@/lib/child-policy";
import { parseCheckoutChoice } from "@/lib/checkout-href";

export const metadata: Metadata = {
  title: "Checkout | Scoutripper",
  // Someone's own booking in the making.
  robots: { index: false, follow: false },
};

interface CheckoutPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/**
 * Checkout for a date of a package and a group (all in the address, see lib/checkout-href.ts). Everything shown
 * is public, so it loads without a login; the form asks for one, and the booking is made at Proceed To Payment.
 */
export default async function CheckoutPage({ searchParams }: CheckoutPageProps) {
  const choice = parseCheckoutChoice(await searchParams);
  if (!choice) notFound();
  const pkg = await getPackageById(choice.packageId);
  // The package's open dates with seats: a date that is gone, sold out or closed can't be booked.
  const departure = pkg?.schedules.find(({ id }) => id === choice.scheduleId);
  if (!pkg || !departure) notFound();

  // The address can be edited: a trek for adults only takes no children, whatever it says.
  const childPolicy = childPolicyOf(pkg);
  const group = childPolicy.allowed ? choice : { ...choice, children: 0 };

  return <Checkout choice={group} trip={checkoutTrip(pkg, departure)} departure={departure} childPolicy={childPolicy} />;
}
