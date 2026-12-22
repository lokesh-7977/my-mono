import { apiRequest, ApiError } from "../service/api-handler";
import { paymentEndpoints } from "./payment.endpoints";
import type { CreatePaymentOrderInput, PaymentOrder, VerifyPaymentInput } from "./payment.types";

export { ApiError };

const auth = (accessToken: string) => ({ Authorization: `Bearer ${accessToken}` });

/** Opens a Razorpay order for a booking (or returns the one already pending for it). */
export async function createPaymentOrder(input: CreatePaymentOrderInput, accessToken: string): Promise<PaymentOrder> {
  return apiRequest<PaymentOrder>({ url: paymentEndpoints.createOrder.endpoint, method: "POST", data: input, headers: auth(accessToken) });
}

/** Checks Razorpay's signature. It proves the payment is real; Razorpay's webhook then confirms the booking. */
export async function verifyPayment(input: VerifyPaymentInput, accessToken: string): Promise<void> {
  await apiRequest<unknown>({ url: paymentEndpoints.verify.endpoint, method: "POST", data: input, headers: auth(accessToken) });
}
