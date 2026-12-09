"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@repo/ui/lib/utils";
import FormLabel from "./form-label";
import FormError from "./form-error";
import FormSelect, { type FormSelectOption } from "./form-select";

/** Select value for the "type your own" entry; never stored in the form. */
const OTHER = "__other__";

interface FormSelectOrInputProps {
    label: React.ReactNode;
    /** A listed option's value, or whatever the user typed after picking "Other". */
    value?: string;
    onChange?: (value: string) => void;
    options: FormSelectOption[];
    placeholder?: string;
    /** Placeholder of the text field shown after "Other". */
    inputPlaceholder?: string;
    otherLabel?: string;
    maxLength?: number;
    required?: boolean;
    error?: string;
}

/**
 * Dropdown of common answers plus "Other", which turns the field into a text
 * input for anything not listed. The value is always the final text, so the
 * form never sees the "Other" marker. Plugs into FormField like FormSelect.
 */
export default function FormSelectOrInput({
    label,
    value = "",
    onChange,
    options,
    placeholder,
    inputPlaceholder = "Type it here",
    otherLabel = "Other",
    maxLength,
    required,
    error,
}: FormSelectOrInputProps) {
    // Typing mode also when the stored value isn't one of the options (e.g. coming back to the step).
    const [typing, setTyping] = useState(() => value !== "" && !options.some((option) => option.value === value));
    /** Back from typing: open the list right away, so it is one click, not two. */
    const [openList, setOpenList] = useState(false);

    if (!typing) {
        return (
            <FormSelect
                defaultOpen={openList}
                label={label}
                value={value}
                onChange={(next) => {
                    if (next === OTHER) {
                        setTyping(true);
                        setOpenList(false);
                        onChange?.("");
                    } else {
                        onChange?.(next);
                    }
                }}
                options={[...options, { value: OTHER, label: otherLabel }]}
                placeholder={placeholder}
                required={required}
                error={error}
            />
        );
    }

    return (
        <div className="space-y-2">
            <FormLabel label={label} required={required} />
            <div className="relative">
                <input
                    // The user just picked "Other": put them straight into the field.
                    autoFocus
                    type="text"
                    value={value}
                    onChange={(event) => onChange?.(event.target.value)}
                    placeholder={inputPlaceholder}
                    maxLength={maxLength}
                    className={cn(
                        "block h-11 w-full rounded-xl border border-border/60 bg-surface pl-4 pr-12 text-base text-foreground outline-none transition-all focus:bg-white focus:ring-1",
                        error ? "focus:border-danger-red focus:ring-danger-red" : "focus:border-primary focus:ring-primary",
                    )}
                />
                <button
                    type="button"
                    onClick={() => {
                        setOpenList(true);
                        setTyping(false);
                        onChange?.("");
                    }}
                    aria-label="Show the list"
                    title="Show the list"
                    className="absolute right-2 top-1/2 flex size-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-foreground transition-colors hover:bg-black/5"
                >
                    <ChevronDown className="size-4" />
                </button>
            </div>
            <FormError message={error} />
        </div>
    );
}
