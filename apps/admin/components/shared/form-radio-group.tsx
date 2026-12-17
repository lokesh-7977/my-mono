"use client";

import { useId } from "react";
import { cn } from "@repo/ui/lib/utils";
import FormError from "./form-error";
import FormLabel from "./form-label";

export interface RadioOption<T extends string> {
    value: T;
    label: string;
    /** A short explanation under the label. */
    hint?: string;
}

interface FormRadioGroupProps<T extends string> {
    label: string;
    options: readonly RadioOption<T>[];
    value: T | undefined;
    onChange: (value: T) => void;
    required?: boolean;
    error?: string;
}

/** One choice from a few, all in view. For longer lists use FormSelect. */
export default function FormRadioGroup<T extends string>({ label, options, value, onChange, required, error }: FormRadioGroupProps<T>) {
    const id = useId();
    return (
        <div role="radiogroup" aria-labelledby={`${id}-label`} className="space-y-2">
            <div id={`${id}-label`}><FormLabel label={label} required={required} /></div>
            <div className="space-y-1">
                {options.map((option) => (
                    <label key={option.value} className="flex w-fit cursor-pointer items-start gap-3 py-1.5">
                        <input type="radio" name={id} checked={value === option.value} onChange={() => onChange(option.value)} className="peer sr-only" />
                        <span
                            aria-hidden
                            className={cn(
                                "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border-2 bg-white transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-primary/40",
                                value === option.value ? "border-primary" : "border-border",
                            )}
                        >
                            {value === option.value && <span className="size-2.5 rounded-full bg-primary" />}
                        </span>
                        <span>
                            <span className="block text-sm font-medium text-foreground">{option.label}</span>
                            {option.hint && <span className="block text-xs text-foreground/60">{option.hint}</span>}
                        </span>
                    </label>
                ))}
            </div>
            <FormError message={error} />
        </div>
    );
}
