"use client";

import { useId, useState } from "react";
import { cn } from "@repo/ui/lib/utils";
import { CountryCodePicker, usePhoneNumber } from "@repo/ui/components/phone-number";
import { describedBy, FieldNote, fieldFrame, FLOATING_CONTROL, FloatingLabel } from "./floating-field";

interface FloatingPhoneFieldProps {
  label: string;
  /** The form field's name; it holds the number in E.164 ("+919815181405"). */
  name: string;
  required?: boolean;
  /** E.164, e.g. a saved number. */
  defaultValue?: string;
  /** A short note under the field. */
  hint?: string;
  /** Shown under the field, in place of the hint, with a red border. */
  error?: string;
  className?: string;
}

/** Whether the number in a form is complete for its country (see the hidden input below). */
export const isPhoneComplete = (form: HTMLFormElement, name: string) =>
  form.querySelector<HTMLInputElement>(`input[type="hidden"][name="${name}"]`)?.dataset.complete === "true";

/**
 * FloatingField for a phone number: the country's flag and code sit at the left behind a thin divider,
 * and the label floats over the number. The number itself (grouping, pasting "+<code>…", E.164) is
 * shared with the portal's PhoneInput (@repo/ui/components/phone-number). The form checks it with
 * isPhoneComplete and passes back an error.
 */
export function FloatingPhoneField({ label, name, required, defaultValue, hint, error, className }: FloatingPhoneFieldProps) {
  const id = useId();
  const noteId = `${id}-note`;
  const phone = usePhoneNumber({ value: defaultValue });
  const [open, setOpen] = useState(false);

  return (
    <div className={className}>
      <div className={cn(fieldFrame(error), "flex", open && !error && "border-primary")}>
        <CountryCodePicker
          country={phone.country}
          onPick={phone.setCountry}
          onOpenChange={setOpen}
          className="rounded-l-md border-r border-zinc-200 pl-3 pr-2.5 font-semibold hover:bg-zinc-50 focus-visible:bg-zinc-50"
        />
        <div className="relative min-w-0 flex-1">
          {/* data-field: which form field this is, for a form clearing its error while typing. */}
          <input {...phone.inputProps} {...describedBy(noteId, { hint, error })} id={id} data-field={name} required={required} placeholder=" " className={FLOATING_CONTROL} />
          <FloatingLabel htmlFor={id} required={required}>{label}</FloatingLabel>
        </div>
        {/* What the form submits: the full number with its country code. */}
        <input type="hidden" name={name} value={phone.e164} data-complete={phone.valid} />
      </div>
      <FieldNote id={noteId} hint={hint} error={error} />
    </div>
  );
}
