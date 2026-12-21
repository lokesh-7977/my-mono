import type { Metadata } from "next";
import { Checkout } from "@/components/checkout/checkout";

export const metadata: Metadata = {
  title: "Checkout | Scoutripper",
  // A booking is private.
  robots: { index: false, follow: false },
};

/** The booking's checkout. The id isn't read yet: the steps show sample data until the booking API is wired. */
export default function CheckoutPage() {
  return <Checkout />;
}
