"use client";

import { useState, type FormEvent } from "react";
import { ArrowRight } from "lucide-react";
import { Button } from "@repo/ui/components/button";
import { FloatingField } from "@/components/shared/floating-field";
import { FloatingPhoneField, isPhoneComplete } from "@/components/shared/floating-phone-field";
import { INDIAN_STATES } from "@/lib/indian-states";
import { scrollToFirstError } from "@/lib/scroll-to-first-error";
import type { ContactInfo } from "./checkout-types";
import { contactErrors, type ContactErrors } from "./contact.schema";
import { StepActions } from "./step-actions";

const COUNTRIES = ["India"] as const;

interface PersonalInfoStepProps {
  /** What was entered before, or the account's name and email. */
  initial: Partial<ContactInfo>;
  onNext: (contact: ContactInfo) => void;
  /** While the details are being saved. */
  saving: boolean;
  error: string | null;
}

/**
 * Who is booking: the API needs every field but the message before taking a payment. Checked on submit, with
 * the message under each field, and the page brings the first one into view; a field's error goes as it is edited.
 */
export function PersonalInfoStep({ initial, onNext, saving, error }: PersonalInfoStepProps) {
  const [errors, setErrors] = useState<ContactErrors>({});

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const text = (name: keyof ContactInfo) => String(form.get(name) ?? "").trim();
    const values: ContactInfo = {
      firstName: text("firstName"),
      lastName: text("lastName"),
      email: text("email"),
      phone: text("phone"),
      address: text("address"),
      city: text("city"),
      state: text("state"),
      country: text("country"),
      pinCode: text("pinCode"),
      message: text("message"),
    };
    const found = contactErrors(values, isPhoneComplete(formElement, "phone"));
    setErrors(found);
    if (Object.keys(found).length === 0) return onNext(values);
    scrollToFirstError(formElement);
  };

  /** Editing a field, or choosing in a dropdown, clears its error. The phone's box names its field in data-field. */
  const clearError = (event: FormEvent<HTMLFormElement>) => {
    const target = event.target as HTMLInputElement;
    const name = (target.name || target.dataset.field) as keyof ContactInfo | undefined;
    if (name && errors[name]) setErrors((current) => ({ ...current, [name]: undefined }));
  };

  return (
    // onChange too: a dropdown reports its choice as a change, not as typing.
    <form onSubmit={submit} onInput={clearError} onChange={clearError} noValidate>
      <h2 className="mb-3 font-bricolage-grotesque text-lg font-bold text-foreground">Personal Information</h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <FloatingField label="First name" name="firstName" error={errors.firstName} required maxLength={100} autoComplete="given-name" defaultValue={initial.firstName} />
        <FloatingField label="Last name" name="lastName" error={errors.lastName} required maxLength={100} autoComplete="family-name" defaultValue={initial.lastName} />
        <FloatingField label="Email Address" name="email" error={errors.email} type="email" required readOnly defaultValue={initial.email} hint="From your account. Booking details are sent here." />
        <FloatingPhoneField label="Phone Number" name="phone" error={errors.phone} required defaultValue={initial.phone} hint="We'll send your booking details to this number." />
        <FloatingField label="Address" name="address" error={errors.address} rows={3} required maxLength={500} autoComplete="street-address" defaultValue={initial.address} className="sm:col-span-2" />
        <FloatingField label="City" name="city" error={errors.city} required maxLength={100} autoComplete="address-level2" defaultValue={initial.city} />
        <FloatingField label="State" name="state" error={errors.state} required options={INDIAN_STATES} placeholder="Select your state" defaultValue={initial.state} />
        <FloatingField label="Country" name="country" required options={COUNTRIES} defaultValue={initial.country ?? "India"} />
        <FloatingField label="Pin" name="pinCode" error={errors.pinCode} required maxLength={20} inputMode="numeric" autoComplete="postal-code" defaultValue={initial.pinCode} />
        <FloatingField label="Special Requirements" name="message" rows={4} maxLength={1000} defaultValue={initial.message} className="sm:col-span-2" />
      </div>
      <StepActions error={error}>
        <Button type="submit" disabled={saving} className="h-11 rounded-lg px-6 font-bold">
          {saving ? "Saving…" : <>Proceed To Payment <ArrowRight /></>}
        </Button>
      </StepActions>
    </form>
  );
}
