/** Body of POST /api/booking. Children need guardianConfirmed: true. */
export interface CreateBookingInput {
  scheduleId: string;
  adultCount: number;
  childCount: number;
  guardianConfirmed?: boolean;
  /** Optional: one per child, in years. */
  childAges?: number[];
}


/** Contact details on a booking (PATCH /api/booking/{id}/contact-info); every field but message is required to pay. */
export interface BookingContactInfo {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  country: string;
  pinCode: string;
  message?: string;
}

/** GET /api/booking/{id}/payment-options: only once the contact details are complete. */
export interface BookingPaymentOptions {
  bookingId: string;
  totalAmount: number;
  currency: string;
  paymentOptions: {
    full: { available: boolean; amount: number };
    /** Only when the departure allows paying part now; the rest is due by balanceDueDate (ISO). */
    deposit: { available: boolean; amount: number | null; remainingAmount: number | null; balanceDueDate: string | null };
  };
}

/** The payment part of GET /api/booking/{id}/summary. Amounts in rupees; dates ISO. */
export interface BookingPaymentSummary {
  paymentStatus: "UNPAID" | "PARTIALLY_PAID" | "PAID";
  paymentType: "FULL" | "DEPOSIT" | "BALANCE" | null;
  amountPaid: number;
  remainingAmount: number;
  balanceDueDate: string | null;
  paymentGateway: string | null;
  paidAt: string | null;
}

/** GET /api/booking/{id}/summary, only the parts the website reads. */
export interface BookingSummary {
  bookingId: string;
  bookingStatus: string;
  paymentSummary: BookingPaymentSummary;
}
