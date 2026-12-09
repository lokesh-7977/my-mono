"use client";

import { useState, type CSSProperties } from "react";
import { DayPicker, type DateRange } from "@daypicker/react";
import "@daypicker/react/style.css";
import { cn } from "@repo/ui/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@repo/ui/components/popover";

export type { DateRange };

interface CommonProps {
    className?: string;
    disabled?: boolean;
    /** The trigger: any element (a button styled like the surrounding inputs). */
    children: React.ReactNode;
    side?: "top" | "right" | "bottom" | "left";
    align?: "start" | "center" | "end";
    sideOffset?: number;
    alignOffset?: number;
    /** Days before this can't be picked. Defaults to today; pass null to allow any past date. */
    minDate?: Date | null;
}

/** Range (default): two months, stays open while both ends are picked. */
interface RangeProps extends CommonProps {
    mode?: "range";
    date: DateRange | undefined;
    setDate: (date: DateRange | undefined) => void;
}

/** Single: one month, closes as soon as a day is picked. */
interface SingleProps extends CommonProps {
    mode: "single";
    date: Date | undefined;
    setDate: (date: Date | undefined) => void;
}

export type DatePickerProps = RangeProps | SingleProps;

/** Brand colours for the calendar (react-day-picker reads these CSS variables). */
const THEME = {
    "--rdp-accent-color": "var(--color-primary)",
    "--rdp-accent-background-color": "var(--color-primary-50)",
} as CSSProperties;

/** Calendar in a popover, opened by clicking `children`. */
export default function DatePicker(props: DatePickerProps) {
    const { className, disabled, children, side, align, sideOffset, alignOffset, minDate } = props;
    const [open, setOpen] = useState(false);
    const before = minDate === null ? undefined : (minDate ?? new Date());
    const disabledDays = before ? { before } : undefined;

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild disabled={disabled}>
                <div className={cn(className)}>{children}</div>
            </PopoverTrigger>
            <PopoverContent
                side={side}
                align={align}
                sideOffset={sideOffset}
                alignOffset={alignOffset}
                // Keep focus on the trigger instead of moving it into the calendar.
                onOpenAutoFocus={(e) => e.preventDefault()}
                className="w-fit overflow-hidden"
            >
                {props.mode === "single" ? (
                    <DayPicker
                        animate
                        style={THEME}
                        mode="single"
                        selected={props.date}
                        // The popover remounts the calendar on every open; start on the picked month.
                        defaultMonth={props.date}
                        onSelect={(day) => {
                            props.setDate(day);
                            if (day) setOpen(false);
                        }}
                        disabled={disabledDays}
                    />
                ) : (
                    <DayPicker
                        animate
                        style={THEME}
                        mode="range"
                        selected={props.date}
                        defaultMonth={props.date?.from}
                        onSelect={props.setDate}
                        numberOfMonths={2}
                        disabled={disabledDays}
                    />
                )}
            </PopoverContent>
        </Popover>
    );
}
