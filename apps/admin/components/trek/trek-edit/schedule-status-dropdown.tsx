"use client";
import { MoreVertical } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@repo/ui/components/dropdown-menu";
import type { Departure } from "@/api/package/package.types";
import { cancelBlocker } from "@/components/activities/insights/departure-utils";
import { useSchedule } from "./schedule-context";

type ScheduleStatusDropdownProps = {
    departure: Departure;
    dateFormatted: string;
};

/** A saved departure's menu: cancel it, or why it can't be cancelled here. */
export default function ScheduleStatusDropdown({ departure, dateFormatted }: ScheduleStatusDropdownProps) {
    const { cancelDeparture, pendingByDeparture } = useSchedule();
    const blocker = cancelBlocker(departure, pendingByDeparture && (pendingByDeparture[departure.id] ?? 0));

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <button
                    type="button"
                    aria-label={`Options for ${dateFormatted}`}
                    onClick={(e) => e.stopPropagation()}
                    className="w-4 h-4 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                >
                    <MoreVertical className="w-4 h-4" />
                </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-fit" onClick={(e) => e.stopPropagation()}>
                {blocker ? (
                    <p className="px-2 py-2 text-xs text-slate-500">Can&apos;t be cancelled: {blocker}.</p>
                ) : (
                    <DropdownMenuItem onSelect={() => cancelDeparture(departure)} className="text-red-600 focus:text-red-600 cursor-pointer">
                        Cancel departure
                    </DropdownMenuItem>
                )}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
