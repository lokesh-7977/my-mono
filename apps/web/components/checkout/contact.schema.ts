import type { ContactInfo } from "./checkout-types";

export type ContactErrors = Partial<Record<keyof ContactInfo, string>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** What is missing or wrong in the details, in the form's order; empty when they can be saved. */
export function contactErrors(values: ContactInfo, phoneComplete: boolean): ContactErrors {
  const errors: ContactErrors = {};
  if (!values.firstName) errors.firstName = "Enter your first name.";
  if (!values.lastName) errors.lastName = "Enter your last name.";
  if (!values.email) errors.email = "Enter your email address.";
  else if (!EMAIL.test(values.email)) errors.email = "Enter a valid email address, like name@example.com.";
  if (!values.phone) errors.phone = "Enter your phone number.";
  else if (!phoneComplete) errors.phone = "Enter a complete phone number for this country.";
  if (!values.address) errors.address = "Enter your address.";
  if (!values.city) errors.city = "Enter your city.";
  if (!values.state) errors.state = "Choose your state.";
  if (!values.pinCode) errors.pinCode = "Enter your pin code.";
  else if (values.country === "India" && !/^\d{6}$/.test(values.pinCode)) errors.pinCode = "Enter a 6-digit pin code.";
  return errors;
}
