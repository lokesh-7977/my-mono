"use client";

import { format, parseISO } from "date-fns";
import { CalendarDays, X } from "lucide-react";
import { cn } from "@repo/ui/lib/utils";
import DatePicker from "@repo/ui/components/date-picker";
import FormLabel from "./form-label";
import FormError from "./form-error";

interface FormDateInputProps {
    label: React.ReactNode;
    /** "YYYY-MM-DD", or "" for no date. */
    value?: string;
    onChange?: (value: string) => void;
    placeholder?: string;
    /** Earliest pickable day. Defaults to today; null allows past dates. */
    minDate?: Date | null;
    required?: boolean;
    error?: string;
}

/** Date field styled like FormInput, with the shared calendar popover. Plugs into FormField. */
export default function FormDateInput({ label, value = "", onChange, placeholder = "Select date", minDate, required, error }: FormDateInputProps) {
    const date = value ? parseISO(value) : undefined;

    return (
        <div className="space-y-2">
            <FormLabel label={label} required={required} />
            <div className="relative">
                <DatePicker mode="single" date={date} setDate={(day) => onChange?.(day ? format(day, "yyyy-MM-dd") : "")} minDate={minDate} align="start">
                    <button
                        type="button"
                        className={cn(
                            "flex h-11 w-full cursor-pointer items-center gap-3 rounded-xl border border-border/60 bg-surface px-4 text-left outline-none transition-all focus:bg-white focus:ring-1",
                            error ? "focus:border-danger-red focus:ring-danger-red" : "focus:border-primary focus:ring-primary",
                        )}
                    >
                        <CalendarDays className="size-4 shrink-0 text-subtle" />
                        <span className={cn("flex-1 truncate", date ? "text-foreground" : "text-foreground/40")}>{date ? format(date, "d MMM yyyy") : placeholder}</span>
                    </button>
                </DatePicker>
                {date && !required && (
                    <button
                        type="button"
                        onClick={() => onChange?.("")}
                        aria-label="Clear date"
                        className="absolute right-3 top-1/2 flex size-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-subtle transition-colors hover:bg-black/5 hover:text-foreground"
                    >
                        <X className="size-3.5" />
                    </button>
                )}
            </div>
            <FormError message={error} />
        </div>
    );
}
