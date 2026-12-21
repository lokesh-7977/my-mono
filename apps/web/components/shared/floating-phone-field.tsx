"use client";

import { useEffect, useId, useState } from "react";
import { cn } from "@repo/ui/lib/utils";
import { CountryCodePicker, usePhoneNumber } from "@repo/ui/components/phone-number";
import { FieldHint, FLOATING_CONTROL, FloatingLabel } from "./floating-field";

interface FloatingPhoneFieldProps {
  label: string;
  /** The form field's name; it holds the number in E.164 ("+919815181405"). */
  name: string;
  required?: boolean;
  /** E.164, e.g. a saved number. */
  defaultValue?: string;
  /** A short note under the field. */
  hint?: string;
  className?: string;
}

/**
 * FloatingField for a phone number: the country's flag and code sit at the left behind a thin divider,
 * and the label floats over the number. The number itself (grouping, pasting "+<code>…", E.164) is
 * shared with the portal's PhoneInput (@repo/ui/components/phone-number). The browser refuses an
 * incomplete number when the form is submitted.
 */
export function FloatingPhoneField({ label, name, required, defaultValue, hint, className }: FloatingPhoneFieldProps) {
  const id = useId();
  const phone = usePhoneNumber({ value: defaultValue });
  const [open, setOpen] = useState(false);
  const { ref } = phone.inputProps;

  // The browser's own check, so the form shows this message like any other.
  useEffect(() => {
    ref.current?.setCustomValidity(phone.inputProps.value && !phone.valid ? "Enter a complete phone number for this country." : "");
  }, [ref, phone.inputProps.value, phone.valid]);

  return (
    <div className={className}>
      <div className={cn("relative flex rounded-md border border-zinc-200 transition-colors focus-within:border-primary", open && "border-primary")}>
        <CountryCodePicker
          country={phone.country}
          onPick={phone.setCountry}
          onOpenChange={setOpen}
          className="rounded-l-md border-r border-zinc-200 pl-3 pr-2.5 font-semibold hover:bg-zinc-50 focus-visible:bg-zinc-50"
        />
        <div className="relative min-w-0 flex-1">
          <input {...phone.inputProps} id={id} required={required} placeholder=" " className={FLOATING_CONTROL} />
          <FloatingLabel htmlFor={id}>{label}</FloatingLabel>
        </div>
        {/* What the form submits: the full number with its country code. */}
        <input type="hidden" name={name} value={phone.e164} />
      </div>
      <FieldHint>{hint}</FieldHint>
    </div>
  );
}
