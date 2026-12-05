"use client";

import { useState } from "react";
import { DayPicker } from "@daypicker/react";
import "@daypicker/react/style.css";
import { cn } from "@repo/ui/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@repo/ui/components/popover";
import { DateRange } from "@daypicker/react";

interface CommonProps {
    className?: string;
    disabled?: boolean;
    children: React.ReactNode;
    side?: "top" | "right" | "bottom" | "left";
    align?: "start" | "center" | "end";
    sideOffset?: number;
    alignOffset?: number;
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

type DatePickerProps = RangeProps | SingleProps;

export default function DatePicker(props: DatePickerProps) {
    const { className, disabled, children, side, align, sideOffset, alignOffset } = props;
    const [open, setOpen] = useState(false);

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild disabled={disabled}>
                <div className={cn(className)}>
                    {children}
                </div>
            </PopoverTrigger>
            <PopoverContent
                side={side}
                align={align}
                sideOffset={sideOffset}
                alignOffset={alignOffset}
                onOpenAutoFocus={(e) => {
                    if (disabled) return;
                    // If we want to keep focus on the trigger (like an input), we prevent default
                    e.preventDefault();
                }}
                className="overflow-hidden w-fit"
            >
                <style jsx global>{`
                    .rdp-root {
                        --rdp-accent-color: var(--color-primary);
                        --rdp-accent-background-color: var(--color-primary-50);
                    }
                `}</style>

                {props.mode === "single" ? (
                    <DayPicker
                        animate
                        mode="single"
                        selected={props.date}
                        // The popover remounts the calendar on every open; start on the picked month.
                        defaultMonth={props.date}
                        onSelect={(day) => {
                            props.setDate(day);
                            if (day) setOpen(false);
                        }}
                        disabled={{ before: new Date() }}
                    />
                ) : (
                    <DayPicker
                        animate
                        mode="range"
                        selected={props.date}
                        defaultMonth={props.date?.from}
                        onSelect={props.setDate}
                        numberOfMonths={2}
                        disabled={{ before: new Date() }}
                    />
                )}
            </PopoverContent>
        </Popover>
    )
}
