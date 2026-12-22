"use client";

import type { FormEvent } from "react";
import { ArrowRight } from "lucide-react";
import { Button } from "@repo/ui/components/button";
import { FloatingField } from "@/components/shared/floating-field";
import { FloatingPhoneField } from "@/components/shared/floating-phone-field";
import { INDIAN_STATES } from "@/lib/indian-states";
import type { ContactInfo } from "./checkout-types";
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

/** Who is booking: the API needs every field but the message before taking a payment. */
export function PersonalInfoStep({ initial, onNext, saving, error }: PersonalInfoStepProps) {
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: keyof ContactInfo) => String(form.get(name) ?? "").trim();
    onNext({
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
    });
  };

  return (
    <form onSubmit={submit}>
      <h2 className="mb-3 font-bricolage-grotesque text-lg font-bold text-foreground">Personal Information</h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <FloatingField label="First name" name="firstName" required maxLength={100} autoComplete="given-name" defaultValue={initial.firstName} />
        <FloatingField label="Last name" name="lastName" required maxLength={100} autoComplete="family-name" defaultValue={initial.lastName} />
        <FloatingField label="Email Address" name="email" type="email" required autoComplete="email" defaultValue={initial.email} />
        <FloatingPhoneField label="Phone Number" name="phone" required defaultValue={initial.phone} hint="We'll send your booking details to this number." />
        <FloatingField label="Address" name="address" rows={3} required maxLength={500} autoComplete="street-address" defaultValue={initial.address} className="sm:col-span-2" />
        <FloatingField label="City" name="city" required maxLength={100} autoComplete="address-level2" defaultValue={initial.city} />
        <FloatingField label="State" name="state" required options={INDIAN_STATES} defaultValue={initial.state ?? "Himachal Pradesh"} />
        <FloatingField label="Country" name="country" required options={COUNTRIES} defaultValue={initial.country ?? "India"} />
        <FloatingField label="Pin" name="pinCode" required maxLength={20} inputMode="numeric" autoComplete="postal-code" defaultValue={initial.pinCode} />
        <FloatingField label="Message" name="message" rows={4} maxLength={1000} defaultValue={initial.message} className="sm:col-span-2" />
      </div>
      <StepActions error={error}>
        <Button type="submit" disabled={saving} className="h-11 rounded-lg px-6 font-bold">
          {saving ? "Saving…" : <>Proceed To Payment <ArrowRight /></>}
        </Button>
      </StepActions>
    </form>
  );
}
