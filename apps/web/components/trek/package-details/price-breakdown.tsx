"use client";

import { useState, type ReactNode } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@repo/ui/components/tooltip";
import { formatPrice } from "@/lib/format-price";

/** One kind of trekker in the total, e.g. 2 adults at ₹999. */
export interface PriceLine {
    count: number;
    /** e.g. "adults". */
    who: string;
    each: number;
}

interface PriceBreakdownProps {
    lines: PriceLine[];
    total: number;
    currency: string;
    /** The total as shown; hovering or tapping it opens the details. */
    children: ReactNode;
}

/** How the total adds up. A tooltip doesn't open on touch by itself, so a tap opens it too; tapping elsewhere closes it. */
export function PriceBreakdown({ lines, total, currency, children }: PriceBreakdownProps) {
    const [open, setOpen] = useState(false);
    return (
        <Tooltip open={open} onOpenChange={setOpen}>
            <TooltipTrigger asChild>
                <button
                    type="button"
                    // Without these a press closes the tooltip.
                    onPointerDown={(event) => event.preventDefault()}
                    onClick={(event) => {
                        event.preventDefault();
                        setOpen(true);
                    }}
                    className="cursor-pointer underline underline-offset-4 transition-colors"
                >
                    {children}
                </button>
            </TooltipTrigger>
            <TooltipContent
                align="start"
                sideOffset={6}
                collisionPadding={12}
                className="block w-72 max-w-[calc(100vw-2rem)] rounded-xl bg-white p-4 text-sm text-foreground shadow-float ring-1 ring-foreground/10 [&_svg]:bg-white [&_svg]:fill-white"
            >
                <p className="mb-3 font-bold">Price details</p>
                {lines.map((line) => (
                    <p key={line.who} className="mb-2 flex justify-between gap-4">
                        <span>{line.each > 0 ? `${formatPrice(line.each, currency)} × ${line.count} ${line.who}` : `${line.count} ${line.who}`}</span>
                        <span>{line.each > 0 ? formatPrice(line.each * line.count, currency) : "Free"}</span>
                    </p>
                ))}
                <p className="mt-3 flex justify-between gap-4 border-t border-zinc-200 pt-3 font-bold">
                    <span>Total</span>
                    <span>{formatPrice(total, currency)}</span>
                </p>
            </TooltipContent>
        </Tooltip>
    );
}
