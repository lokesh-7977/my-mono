import type { PriceLine } from "@/components/trek/package-details/price-breakdown";

export type CheckoutStep = "PERSONAL_INFO" | "PAYMENT" | "RECEIPT";

export const CHECKOUT_STEPS: { step: CheckoutStep; label: string }[] = [
  { step: "PERSONAL_INFO", label: "Personal Info" },
  { step: "PAYMENT", label: "Payment" },
  { step: "RECEIPT", label: "Receipt" },
];

/** What the checkout shows about the trek being booked. */
export interface CheckoutTrip {
  packageTitle: string;
  /** Who runs the trek. `id` is their public page (/host/{id}), or null when they have none. */
  host: { name: string; avatarUrl: string | null; id: string | null };
  /** e.g. "1 Night / 2 Days". */
  duration: string;
  /** ISO dates. */
  startDate: string;
  endDate: string;
  /** Fixed once booked: changing them means a new booking. */
  trekkers: { adults: number; children: number };
  /** The vendor's own words, or null. */
  cancellationPolicy: string | null;
}

export interface CheckoutPrices {
  currency: string;
  lines: PriceLine[];
  /** Rupees off, shown as a negative line; 0 hides it. */
  discount: number;
  bookingFee: number;
  total: number;
}

/** What can be paid now (GET /api/booking/{id}/payment-options), known once the contact details are saved. */
export interface CheckoutPaymentOptions {
  full: number;
  /** null when the departure doesn't take a deposit. dueBy: ISO. */
  deposit: { amount: number; remaining: number; dueBy: string } | null;
}

/** The trekker's details, as the booking stores them. */
export interface ContactInfo {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  country: string;
  pinCode: string;
  message: string;
}

export type PaymentChoice = "DEPOSIT" | "FULL";

/** What the receipt shows after paying. */
export interface CheckoutReceipt {
  orderNumber: string;
  /** ISO. */
  paidAt: string;
  paymentMethod: string;
  paid: number;
  /** The rest, and when it is due (ISO); null when paid in full. */
  balance: { amount: number; dueBy: string } | null;
}
