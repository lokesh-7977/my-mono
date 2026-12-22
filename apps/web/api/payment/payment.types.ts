/** Body of POST /api/payment/create-order. PARTIAL is the deposit. */
export interface CreatePaymentOrderInput {
  bookingId: string;
  amountType: "FULL" | "PARTIAL";
}

/** A Razorpay order for a booking, to open Razorpay's checkout with. Amounts in rupees. */
export interface PaymentOrder {
  paymentId: string;
  bookingId: string;
  paymentType: string;
  amount: number;
  currency: string;
  razorpayOrderId: string;
  razorpayKeyId: string;
}

/** Body of POST /api/payment/verify: what Razorpay's checkout hands back. */
export interface VerifyPaymentInput {
  paymentId: string;
  razorpayPaymentId: string;
  razorpayOrderId: string;
  razorpaySignature: string;
}
