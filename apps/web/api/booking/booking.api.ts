import { apiRequest, ApiError } from "../service/api-handler";
import { bookingEndpoints } from "./booking.endpoints";
import type { BookingContactInfo, BookingPaymentOptions, BookingSummary, CreateBookingInput } from "./booking.types";

export { ApiError };

const auth = (accessToken: string) => ({ Authorization: `Bearer ${accessToken}` });

/** Books a date for a group: PENDING, holding no seat until it is paid. Returns its id. */
export async function createBooking(input: CreateBookingInput, accessToken: string): Promise<{ id: string }> {
  return apiRequest<{ id: string }>({ url: bookingEndpoints.create.endpoint, method: "POST", data: input, headers: auth(accessToken) });
}

/** Saves the contact details of a pending booking. */
export async function updateBookingContactInfo(id: string, input: BookingContactInfo, accessToken: string): Promise<void> {
  await apiRequest<unknown>({ url: bookingEndpoints.contactInfo(id).endpoint, method: "PATCH", data: input, headers: auth(accessToken) });
}

/** What can be paid now: in full, and a deposit when the departure allows one. Needs the contact details saved first. */
export async function getBookingPaymentOptions(id: string, accessToken: string): Promise<BookingPaymentOptions> {
  return apiRequest<BookingPaymentOptions>({ url: bookingEndpoints.paymentOptions(id).endpoint, headers: auth(accessToken) });
}

/** A booking's status and what has been paid on it. */
export async function getBookingSummary(id: string, accessToken: string): Promise<BookingSummary> {
  return apiRequest<BookingSummary>({ url: bookingEndpoints.summary(id).endpoint, headers: auth(accessToken) });
}
