"use client";

import { useState } from "react";
import { cn } from "@repo/ui/lib/utils";
import { CountryCodePicker, DEFAULT_COUNTRY, usePhoneNumber, type CountryCode } from "@repo/ui/components/phone-number";
import FormLabel from "./form-label";
import FormError from "./form-error";

interface PhoneInputProps {
  label: React.ReactNode;
  /** E.164, e.g. "+919876543210"; "" when empty. */
  value?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  error?: string;
  defaultCountry?: CountryCode;
  /** Fix the country to defaultCountry: the picker is shown but cannot be opened. */
  lockCountry?: boolean;
}

/**
 * Phone number with a searchable country picker, in the portal's label-above-field frame. The number
 * itself (grouping, pasting, E.164) is shared with the website (@repo/ui/components/phone-number).
 * Validate with isValidPhoneNumber from libphonenumber-js.
 */
export function PhoneInput({ label, value = "", onChange, placeholder, required, error, defaultCountry = DEFAULT_COUNTRY, lockCountry = false }: PhoneInputProps) {
  const phone = usePhoneNumber({ value, onChange, defaultCountry, lockCountry });
  const [open, setOpen] = useState(false);

  return (
    <div className="space-y-2">
      <FormLabel label={label} required={required} />
      <div
        className={cn(
          "flex h-11 items-center rounded-xl border border-border/60 bg-surface transition-all focus-within:bg-white focus-within:ring-1",
          error ? "focus-within:border-danger-red focus-within:ring-danger-red" : "focus-within:border-primary focus-within:ring-primary",
          // Focus moves into the picker's search box while it is open: keep the field highlighted.
          open && (error ? "border-danger-red bg-white ring-1 ring-danger-red" : "border-primary bg-white ring-1 ring-primary"),
        )}
      >
        <CountryCodePicker
          country={phone.country}
          onPick={phone.setCountry}
          suggested={defaultCountry}
          locked={lockCountry}
          onOpenChange={setOpen}
          // No own outline: the wrapper's focus-within ring is the field's only focus style,
          // same as FormInput. Keyboard focus also tints the button.
          className={cn(
            "h-full rounded-l-xl border-r border-border/60 pl-3 pr-2 hover:bg-zinc-100 focus-visible:bg-zinc-100",
            open && "bg-surface",
            lockCountry && "pr-3 hover:bg-transparent",
          )}
        />
        <input {...phone.inputProps} placeholder={placeholder} className="h-full w-full min-w-0 rounded-r-xl bg-transparent px-3 text-foreground outline-none" />
      </div>
      <FormError message={error} />
    </div>
  );
}
