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
  /** Free cancellation until then (ISO), or null when there is none. */
  cancelBefore: string | null;
  /** Share of the total paid to reserve, e.g. 20. */
  depositPercent: number;
}

export interface CheckoutPrices {
  currency: string;
  lines: PriceLine[];
  /** Rupees off, shown as a negative line; 0 hides it. */
  discount: number;
  bookingFee: number;
  total: number;
  /** Paid now to reserve; the rest is due before the trek. */
  deposit: number;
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
