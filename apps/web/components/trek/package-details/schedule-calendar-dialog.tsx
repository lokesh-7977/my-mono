"use client";

import { createContext, useContext, useMemo, useRef, useState, type ComponentProps, type CSSProperties } from "react";
import { DayButton, DayPicker } from "@daypicker/react";
import "@daypicker/react/style.css";
import { CalendarDays } from "lucide-react";
import { Button } from "@repo/ui/components/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@repo/ui/components/dialog";
import { cn } from "@repo/ui/lib/utils";

/** Months shown at first, and added by each "Load more dates". */
const MONTHS_PER_PAGE = 6;
/** The list and the calendar open on top of each other, so they share one width. */
export const SCHEDULE_POPUP_WIDTH = "max-w-[95vw] sm:max-w-150";
const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

/** A departure as the calendar shows it. */
export interface CalendarSchedule {
    id: string;
    /** The departure's date in India, at local midnight: what the calendar compares days with. */
    day: Date;
    /** e.g. "Mon 18 Jan, 2027". */
    date: string;
    /** The exact price as a sentence part, e.g. "₹1,21,030/- person". */
    price: string;
    /** Fits under a day: "₹999", "₹1.21L"; null when the price is on request. */
    shortPrice: string | null;
    /** Has seats for everyone going. */
    bookable: boolean;
    limited: boolean;
    status: string;
}

interface ScheduleCalendarDialogProps {
    /** Soonest first, at least one. */
    schedules: CalendarSchedule[];
    selectedId: string | null;
    onSelect: (id: string) => void;
    /** The departure to open on, e.g. the one being looked at in the list. */
    openOnId: string | null;
}

const dayKey = (day: Date) => `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
const monthsBetween = (from: Date, to: Date) => (to.getFullYear() - from.getFullYear()) * 12 + to.getMonth() - from.getMonth();

/** Departures by day, for the day buttons (DayPicker renders them itself, so they can't take props). */
const SchedulesByDay = createContext<Map<string, CalendarSchedule>>(new Map());

/** The day number with the price under it; a dot marks the last seats. The "!" classes override DayPicker's own stylesheet. */
function ScheduleDayButton({ className, ...props }: ComponentProps<typeof DayButton>) {
    const schedule = useContext(SchedulesByDay).get(dayKey(props.day.date));
    const { selected } = props.modifiers;
    return (
        <DayButton
            {...props}
            // The exact price, as the one shown may be shortened.
            title={schedule && (schedule.bookable ? schedule.price : schedule.status)}
            aria-label={schedule ? [schedule.date, schedule.price, schedule.status].join(", ") : props["aria-label"]}
            className={cn(
                className,
                "relative flex h-13! w-full! flex-col items-center justify-center gap-0.5 rounded-lg! border! text-sm font-semibold transition-colors",
                !schedule && "border-transparent! font-normal text-zinc-400!",
                schedule && !schedule.bookable && "border-zinc-100! bg-zinc-50! text-zinc-400!",
                schedule?.bookable && !selected && "cursor-pointer border-zinc-200! text-slate-800! hover:border-primary! hover:bg-primary/5!",
                schedule?.bookable && selected && "cursor-pointer border-primary! bg-primary! text-white!",
            )}
        >
            <span className="leading-none">{props.day.date.getDate()}</span>
            {schedule?.shortPrice && <span className={cn("text-[9px] font-bold leading-none tracking-tight sm:text-micro", !schedule.bookable ? "text-zinc-400" : selected ? "text-white" : "text-[#f97316]")}>{schedule.shortPrice}</span>}
            {schedule?.limited && <span aria-hidden className={cn("absolute right-1 top-1 size-1.5 rounded-full", selected ? "bg-white" : "bg-red-400")} />}
        </DayButton>
    );
}

/**
 * Calendar button and its popup: the months below each other, from the first departure's to the last's.
 * Picking a date closes it. Every departure arrives with the page today, so "Load more dates" only shows
 * more months; once the API sends them in pages it loads the next one
 * (apps/docs/checklists/package/public-departures-checklist.md).
 */
export function ScheduleCalendarDialog({ schedules, selectedId, onSelect, openOnId }: ScheduleCalendarDialogProps) {
    const [open, setOpen] = useState(false);
    const [monthCount, setMonthCount] = useState(MONTHS_PER_PAGE);
    const scrollRef = useRef<HTMLDivElement>(null);
    // If a day has several departures, the earliest one with enough seats wins; the list shows them all.
    const byDay = useMemo(
        () => new Map([...schedules].reverse().sort((a, b) => Number(a.bookable) - Number(b.bookable)).map((schedule) => [dayKey(schedule.day), schedule])),
        [schedules],
    );

    const firstDay = schedules[0]!.day;
    const totalMonths = monthsBetween(firstDay, schedules.at(-1)!.day) + 1;
    const openOn = schedules.find((schedule) => schedule.id === openOnId) ?? schedules[0]!;

    const handleOpenChange = (next: boolean) => {
        // Enough pages to include the month it opens on.
        if (next) setMonthCount(Math.ceil((monthsBetween(firstDay, openOn.day) + 1) / MONTHS_PER_PAGE) * MONTHS_PER_PAGE);
        setOpen(next);
    };

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogTrigger asChild>
                <button
                    type="button"
                    aria-label="Show as a calendar"
                    title="Show as a calendar"
                    className="flex size-8 cursor-pointer items-center justify-center rounded-md text-primary transition-colors hover:bg-zinc-100"
                >
                    <CalendarDays className="size-4.5" />
                </button>
            </DialogTrigger>
            <DialogContent
                // Focus stays off the first day, which would scroll the calendar back to the top.
                onOpenAutoFocus={(event) => {
                    event.preventDefault();
                    scrollRef.current?.querySelector(`[data-day="${dayKey(openOn.day)}"]`)?.scrollIntoView({ block: "center" });
                    scrollRef.current?.focus({ preventScroll: true });
                }}
                className={cn("flex max-h-[85vh] flex-col gap-0 overflow-hidden rounded-2xl p-0 shadow-2xl", SCHEDULE_POPUP_WIDTH)}
            >
                <div className="flex shrink-0 flex-col gap-1 px-5 pb-3 pt-4">
                    <DialogTitle className="text-lg font-bold tracking-tight text-slate-800">Select a Date</DialogTitle>
                    <DialogDescription className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-zinc-500">
                        Prices are per person.
                        {schedules.some((schedule) => schedule.limited) && (
                            <span className="flex items-center gap-1.5">
                                <span aria-hidden className="size-1.5 rounded-full bg-red-400" /> Limited seats left
                            </span>
                        )}
                    </DialogDescription>
                </div>
                <div ref={scrollRef} tabIndex={-1} className="custom-scrollbar flex-1 overflow-y-auto px-5 pb-5 outline-none">
                    {/* One row of weekdays for every month. Inside the scroller, so a scrollbar can't push it off the columns. */}
                    <div aria-hidden className="sticky top-0 z-10 -mx-5 grid grid-cols-7 gap-1 border-b border-zinc-200 bg-white px-6 pb-2 text-center text-xs font-semibold text-zinc-400">
                        {WEEKDAYS.map((weekday) => <span key={weekday}>{weekday}</span>)}
                    </div>
                    <SchedulesByDay.Provider value={byDay}>
                        <DayPicker
                            mode="single"
                            selected={schedules.find((schedule) => schedule.id === selectedId)?.day}
                            onSelect={(_, day) => {
                                const schedule = byDay.get(dayKey(day));
                                if (!schedule?.bookable) return;
                                onSelect(schedule.id);
                                setOpen(false);
                            }}
                            disabled={(day) => !byDay.get(dayKey(day))?.bookable}
                            month={firstDay}
                            numberOfMonths={Math.min(monthCount, totalMonths)}
                            hideNavigation
                            hideWeekdays
                            components={{ DayButton: ScheduleDayButton }}
                            style={{ "--rdp-accent-color": "var(--color-primary)" } as CSSProperties}
                            classNames={{
                                root: "w-full",
                                months: "flex w-full max-w-none! flex-col gap-0",
                                month: "w-full",
                                month_caption: "px-1 pb-2 pt-5 text-sm font-bold text-slate-700",
                                month_grid: "w-full table-fixed border-separate border-spacing-1",
                                day: "h-13! w-auto! p-0 text-center",
                                disabled: "",
                                selected: "",
                            }}
                        />
                    </SchedulesByDay.Provider>
                    {monthCount < totalMonths && (
                        <Button type="button" variant="secondary" onClick={() => setMonthCount(monthCount + MONTHS_PER_PAGE)} className="mt-5 h-11 w-full cursor-pointer rounded-xl bg-zinc-100 font-bold text-slate-800 hover:bg-zinc-200">
                            Load more dates
                        </Button>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}
